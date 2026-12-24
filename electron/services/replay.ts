import { copyFile, readFile, stat, writeFile } from 'node:fs/promises'
import https from 'node:https'
import { join } from 'node:path'
import type { ReplayStatus } from '../../shared/types'

/**
 * Abre o replay da sua própria partida pelo cliente do LoL e pula para o minuto
 * pela Replay API oficial (https://developer.riotgames.com/docs/lol). Só funciona
 * em replay: não toca em partida ao vivo.
 */

/** Quantos segundos antes da morte o replay começa. */
export const LEAD_SEC = 20
const FLAG = 'EnableReplayApi'

/** Liga a Replay API no texto do game.cfg, sem mexer no resto. */
export function withReplayApi(cfg: string): string {
  const eol = cfg.includes('\r\n') ? '\r\n' : '\n'
  const lines = cfg.split(/\r?\n/)
  const isSection = (l: string) => /^\s*\[.*\]\s*$/.test(l)
  const start = lines.findIndex((l) => /^\s*\[General\]\s*$/i.test(l))
  if (start < 0) return ['[General]', `${FLAG}=1`, ...(cfg ? ['', ...lines] : [''])].join(eol)
  let end = lines.findIndex((l, i) => i > start && isSection(l))
  if (end < 0) end = lines.length
  const at = lines.findIndex((l, i) => i > start && i < end && new RegExp(`^\\s*${FLAG}\\s*=`, 'i').test(l))
  if (at >= 0) lines[at] = `${FLAG}=1`
  else lines.splice(start + 1, 0, `${FLAG}=1`)
  return lines.join(eol)
}

export function replayApiOn(cfg: string): boolean {
  let general = false
  for (const l of cfg.split(/\r?\n/)) {
    const s = /^\s*\[(.*)\]\s*$/.exec(l)
    if (s) general = s[1].trim().toLowerCase() === 'general'
    else if (general && new RegExp(`^\\s*${FLAG}\\s*=\\s*1\\s*$`, 'i').test(l)) return true
  }
  return false
}

type Playback = { time?: number; length?: number; paused?: boolean }

/** Conversa com a Replay API do jogo (127.0.0.1:2999). */
export class ReplayApi {
  private readonly agent = new https.Agent({ rejectUnauthorized: false })
  constructor(private readonly baseUrl = process.env.LIVE_CLIENT_URL ?? 'https://127.0.0.1:2999') {}

  playback(body?: { time: number; paused: boolean }): Promise<Playback | null> {
    const payload = body && JSON.stringify(body)
    return new Promise((resolve) => {
      const req = https.request(
        `${this.baseUrl}/replay/playback`,
        { agent: this.agent, method: body ? 'POST' : 'GET', timeout: 2000, headers: payload ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } : {} },
        (res) => {
          const chunks: Buffer[] = []
          res.on('data', (c: Buffer) => chunks.push(c))
          res.on('end', () => {
            if ((res.statusCode ?? 500) >= 400) return resolve(null)
            try {
              resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')) as Playback)
            } catch {
              resolve(body ? {} : null)
            }
          })
        },
      )
      req.on('timeout', () => req.destroy())
      req.on('error', () => resolve(null))
      req.end(payload)
    })
  }
}

interface Deps {
  request: (method: string, path: string, body?: unknown) => Promise<unknown>
  api: Pick<ReplayApi, 'playback'>
  installPath: () => string
  /** Na fila, na Seleção ou em partida: não abre nem mexe em arquivo. */
  busy: () => boolean
  onStatus: (s: ReplayStatus) => void
  log?: (msg: string) => void
  wait?: (ms: number) => Promise<void>
}

const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`

export class ReplayService {
  private status: ReplayStatus = { gameId: null, step: 'idle', message: null }
  /** Replay que este app abriu por último. */
  private opened: number | null = null
  private running = false

  constructor(private readonly d: Deps) {}

  private set(gameId: number | null, step: ReplayStatus['step'], message: string | null): ReplayStatus {
    this.status = { gameId, step, message }
    this.d.log?.(`replay ${gameId ?? '-'}: ${step}${message ? ` (${message})` : ''}`)
    this.d.onStatus(this.status)
    return this.status
  }

  private cfgPath(): string {
    return join(this.d.installPath(), 'Config', 'game.cfg')
  }

  /** null = não achei o game.cfg. */
  async isEnabled(): Promise<boolean | null> {
    const cfg = await readFile(this.cfgPath(), 'latin1').catch(() => null)
    return cfg === null ? null : replayApiOn(cfg)
  }

  /** Só roda quando você clica em "Ativar". Guarda uma cópia do arquivo antes. */
  async enable(): Promise<{ ok: boolean; error: string | null }> {
    if (this.d.busy() || this.running || (await this.d.api.playback())) return { ok: false, error: 'Feche a partida ou o replay antes de ativar.' }
    const file = this.cfgPath()
    try {
      // latin1 preserva cada byte do arquivo.
      const cfg = await readFile(file, 'latin1')
      if (!replayApiOn(cfg)) {
        const backup = `${file}.antes-do-draft-companion`
        if (!(await stat(backup).catch(() => null))) await copyFile(file, backup)
        await writeFile(file, withReplayApi(cfg), 'latin1')
      }
      this.d.log?.('Replay API ligada no game.cfg')
      return { ok: true, error: null }
    } catch (e) {
      this.d.log?.(`Replay API: ${(e as Error).message}`)
      return { ok: false, error: 'Não consegui mudar o game.cfg. Confira a pasta do LoL em Configurações, Cliente.' }
    }
  }

  async open(gameId: number, deathAt: number): Promise<ReplayStatus> {
    if (this.running) return this.status
    if (!Number.isSafeInteger(gameId) || gameId <= 0) return this.set(null, 'error', 'Partida sem número no cliente.')
    if (this.d.busy()) return this.set(gameId, 'error', 'Termine a fila ou a partida antes de abrir o replay.')
    this.running = true
    try {
      return await this.run(gameId, Math.max(0, deathAt - LEAD_SEC))
    } catch (e) {
      this.d.log?.(`replay ${gameId}: ${(e as Error).message}`)
      return this.set(gameId, 'error', 'O cliente do LoL não abriu o replay. Confira se ele está aberto.')
    } finally {
      this.running = false
    }
  }

  private async run(gameId: number, time: number): Promise<ReplayStatus> {
    const current = await this.d.api.playback()
    if (current) {
      if (this.opened === gameId) return this.seek(gameId, time)
      return this.set(gameId, 'error', 'Já tem um replay aberto. Feche ele e clique de novo.')
    }
    this.opened = null
    this.set(gameId, 'preparing', 'Procurando o replay…')
    await this.ready(gameId)
    if (this.status.step === 'error') return this.status
    const enabled = await this.isEnabled()
    // O jogo pode ter começado enquanto o arquivo baixava.
    if (this.d.busy()) return this.set(gameId, 'error', 'Termine a fila ou a partida antes de abrir o replay.')
    await this.d.request('POST', `/lol-replays/v1/rofls/${gameId}/watch`, CONTEXT)
    this.opened = gameId
    if (enabled === false) return this.set(gameId, 'manual', `Replay abrindo. Vá até ${clock(time)} na barra de tempo.`)
    this.set(gameId, 'loading', 'Abrindo o replay…')
    // Carregar o replay leva de segundos a uns 2 minutos em PC mais lento.
    for (let i = 0; i < 90; i++) {
      await this.wait(2000)
      const p = await this.d.api.playback()
      if (p && (p.length ?? 0) > 0) return this.seek(gameId, time)
    }
    return this.set(gameId, 'manual', `Não consegui pular sozinho. Vá até ${clock(time)} na barra de tempo.`)
  }

  private async seek(gameId: number, time: number): Promise<ReplayStatus> {
    for (let i = 0; i < 5; i++) {
      if (await this.d.api.playback({ time, paused: false })) return this.set(gameId, 'done', `Replay em ${clock(time)}.`)
      await this.wait(1000)
    }
    return this.set(gameId, 'manual', `Não consegui pular sozinho. Vá até ${clock(time)} na barra de tempo.`)
  }

  /** Espera o arquivo do replay ficar pronto, baixando se precisar. */
  private async ready(gameId: number): Promise<void> {
    let asked = false
    let missing = 0
    for (let i = 0; i < 90; i++) {
      const m = (await this.d.request('GET', `/lol-replays/v1/metadata/${gameId}`).catch(() => null)) as { state?: string; downloadProgress?: number } | null
      const state = m?.state
      if (state === 'watch') return
      if (state === 'incompatible') return void this.set(gameId, 'error', 'Este replay é de um patch antigo e o LoL não abre mais.')
      if (state === 'missingOrExpired' || state === 'lost' || state === 'unsupported') return void this.set(gameId, 'error', 'O LoL não tem mais o replay desta partida.')
      if (state === 'download' || state === 'retryDownload') {
        if (!asked) {
          asked = true
          this.set(gameId, 'preparing', 'Baixando o replay…')
          await this.d.request('POST', `/lol-replays/v1/rofls/${gameId}/download`, CONTEXT)
        }
      } else if (!state && ++missing > 5) return void this.set(gameId, 'error', 'O cliente do LoL não encontrou o replay desta partida.')
      await this.wait(1500)
    }
    this.set(gameId, 'error', 'O replay demorou demais para baixar. Tente de novo.')
  }

  private wait(ms: number): Promise<void> {
    return this.d.wait ? this.d.wait(ms) : new Promise((r) => setTimeout(r, ms))
  }
}

const CONTEXT = { componentType: 'replay-button_match-history' }
