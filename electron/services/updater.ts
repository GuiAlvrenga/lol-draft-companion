import { createHash } from 'node:crypto'
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { UpdateStatus } from '../../shared/types'

/**
 * Atualização automática: baixa a pasta out/ da versão nova (só JavaScript,
 * HTML e imagens do app, nunca um .exe) do branch "release" do GitHub,
 * confere o hash de cada arquivo e deixa pronta em userData/updates/<versão>.
 * O launcher.cjs abre essa versão na próxima vez que o app iniciar.
 */

const REPO = 'GuiAlvrenga/lol-draft-companion'
const BASE = process.env.UPDATE_BASE_URL ?? `https://raw.githubusercontent.com/${REPO}/release`
const CHECK_EVERY_MS = 6 * 3_600_000
/** Depois de uma falha (rede, cache do GitHub), tenta de novo bem antes das 6 h. */
const RETRY_AFTER_MS = 10 * 60_000

interface Manifest {
  version: string
  builtAt: string
  files: { path: string; size: number; sha256: string }[]
}

type Fetcher = (url: string) => Promise<Response>

export function isNewer(a: string, b: string): boolean {
  const pa = a.split('.').map(Number)
  const pb = b.split('.').map(Number)
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0)
  return false
}

export class Updater {
  private status: UpdateStatus
  private timer: NodeJS.Timeout | null = null
  private busy = false
  private retry: NodeJS.Timeout | null = null

  constructor(
    private readonly userData: string,
    private readonly currentVersion: string,
    private readonly fetcher: Fetcher,
    private readonly onStatus: (s: UpdateStatus) => void,
    private readonly log: (msg: string) => void = () => {},
  ) {
    this.status = { current: currentVersion, latest: null, state: 'idle', progress: 0, error: null, notes: null }
  }

  getStatus(): UpdateStatus {
    return this.status
  }

  start(): void {
    void this.check()
    this.timer = setInterval(() => void this.check(), CHECK_EVERY_MS)
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer)
    if (this.retry) clearTimeout(this.retry)
  }

  /**
   * Endereço fixo no commit atual do branch release. O cache do GitHub pode
   * servir o manifesto antigo com arquivos novos por alguns minutos depois de
   * uma publicação; preso a um commit, manifesto e arquivos sempre batem.
   */
  private async pinnedBase(): Promise<string> {
    if (process.env.UPDATE_BASE_URL) return BASE
    try {
      const res = await this.fetcher(`https://api.github.com/repos/${REPO}/commits/release`)
      if (!res.ok) return BASE
      const sha = ((await res.json()) as { sha?: string }).sha
      return sha && /^[0-9a-f]{40}$/.test(sha) ? `https://raw.githubusercontent.com/${REPO}/${sha}` : BASE
    } catch {
      return BASE
    }
  }

  private set(patch: Partial<UpdateStatus>): void {
    this.status = { ...this.status, ...patch }
    this.onStatus(this.status)
  }

  /** Procura versão nova e, se houver, já baixa em segundo plano. */
  async check(): Promise<UpdateStatus> {
    if (this.busy || this.status.state === 'ready') return this.status
    this.busy = true
    this.set({ state: 'checking', error: null })
    try {
      const base = await this.pinnedBase()
      const res = await this.fetcher(`${base}/out/version.json?t=${Date.now()}`)
      if (res.status === 404) throw new Error('Nenhuma versão publicada ainda (ou o repositório está privado).')
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const manifest = (await res.json()) as Manifest
      if (!manifest?.version || !Array.isArray(manifest.files)) throw new Error('Manifesto inválido')
      if (!isNewer(manifest.version, this.currentVersion)) {
        this.set({ state: 'upToDate', latest: manifest.version })
        return this.status
      }
      this.set({ state: 'downloading', latest: manifest.version, progress: 0 })
      await this.download(manifest, base)
      this.set({ state: 'ready', progress: 1 })
      this.log(`atualização ${manifest.version} baixada`)
    } catch (e) {
      this.set({ state: 'error', error: (e as Error).message })
      this.log(`falha na atualização: ${(e as Error).message}`)
      if (this.timer && !this.retry) {
        this.retry = setTimeout(() => {
          this.retry = null
          void this.check()
        }, RETRY_AFTER_MS)
      }
    } finally {
      this.busy = false
    }
    return this.status
  }

  private async download(m: Manifest, base: string): Promise<void> {
    if (!/^\d+\.\d+\.\d+$/.test(m.version)) throw new Error('Versão inválida')
    const root = join(this.userData, 'updates')
    const tmp = join(root, `${m.version}.tmp`)
    const final = join(root, m.version)
    await rm(tmp, { recursive: true, force: true })
    let done = 0
    const total = m.files.reduce((a, f) => a + f.size, 0) || 1
    for (const f of m.files) {
      if (f.path.includes('..') || f.path.startsWith('/') || /^[a-z]:/i.test(f.path)) throw new Error(`Caminho inválido: ${f.path}`)
      const res = await this.fetcher(`${base}/out/${f.path.split('/').map(encodeURIComponent).join('/')}?v=${m.version}`)
      if (!res.ok) throw new Error(`HTTP ${res.status} em ${f.path}`)
      const body = Buffer.from(await res.arrayBuffer())
      const hash = createHash('sha256').update(body).digest('hex')
      if (hash !== f.sha256) throw new Error(`Arquivo corrompido: ${f.path}`)
      const dest = join(tmp, ...f.path.split('/'))
      await mkdir(dirname(dest), { recursive: true })
      await writeFile(dest, body)
      done += f.size
      this.set({ progress: Math.min(0.99, done / total) })
    }
    await writeFile(join(tmp, 'version.json'), JSON.stringify(m))
    // O main é ESM: sem este package.json o Node trataria os .js como CommonJS.
    await writeFile(join(tmp, 'package.json'), JSON.stringify({ type: 'module' }))
    await rm(final, { recursive: true, force: true })
    await rename(tmp, final)
    await writeFile(join(root, 'current.json'), JSON.stringify({ version: m.version }))
    // Mantém só a versão nova e a que está rodando.
    for (const name of await readdir(root).catch(() => [] as string[])) {
      if (name === 'current.json' || name === m.version || name === this.currentVersion) continue
      await rm(join(root, name), { recursive: true, force: true }).catch(() => undefined)
    }
  }
}

/** Versão do bundle que está rodando (out/version.json ao lado do main). */
export async function runningVersion(mainDir: string, fallback: string): Promise<string> {
  try {
    const v = JSON.parse(await readFile(join(mainDir, '..', 'version.json'), 'utf8')) as { version?: string }
    return v.version ?? fallback
  } catch {
    return fallback
  }
}
