import { mkdir, readFile, readdir, rm, stat, writeFile, rename } from 'node:fs/promises'
import { dirname, join, normalize, sep } from 'node:path'
import type { ChampionSummary, DataStatus, ItemStats, StaticData } from '../../shared/types'

/**
 * Download e cache local do Riot Data Dragon, por patch.
 *
 * Estrutura em disco (userData/ddragon):
 *   meta.json                       -> { version, lastSync }
 *   <versão>/data/<arquivo>.json    -> champion, item, runesReforged, summoner
 *   cdn/<caminho>                   -> imagens servidas pelo protocolo dd://
 */

const BASE = 'https://ddragon.leagueoflegends.com'
const LANGUAGE = 'pt_BR'
const DATA_FILES = ['champion', 'item', 'runesReforged', 'summoner'] as const
type DataFile = (typeof DATA_FILES)[number]

type Fetcher = (url: string) => Promise<Response>

interface Meta {
  version: string
  lastSync: number
}

/** Atributos que o Data Dragon só traz no texto do item. */
export function describedStats(description: string): Pick<ItemStats, 'haste' | 'lethality' | 'armorPen' | 'magicPen'> {
  const block = (description.split('</stats>')[0] ?? '').replace(/<[^>]+>/g, '')
  const n = (re: RegExp) => Number(block.match(re)?.[1] ?? 0)
  const haste = n(/(\d+)\s+de Acelera[çc][ãa]o de Habilidade/i)
  const lethality = n(/(\d+)\s+de Letalidade/i)
  const armorPen = n(/(\d+)%\s+de Penetra[çc][ãa]o de Armadura/i)
  const magicPen = n(/(\d+)%\s+de Penetra[çc][ãa]o M[áa]gica/i)
  return { ...(haste ? { haste } : {}), ...(lethality ? { lethality } : {}), ...(armorPen ? { armorPen } : {}), ...(magicPen ? { magicPen } : {}) }
}

export class DataDragon {
  private readonly root: string
  private status: DataStatus = {
    version: null,
    language: LANGUAGE,
    lastSync: null,
    syncing: false,
    error: null,
    championCount: 0,
    itemCount: 0,
    cacheBytes: 0,
  }
  private champions: ChampionSummary[] = []
  private syncing: Promise<DataStatus> | null = null

  constructor(
    userDataDir: string,
    private readonly fetcher: Fetcher,
    private readonly getTtlHours: () => number,
    private readonly onStatus: (s: DataStatus) => void = () => {},
  ) {
    this.root = join(userDataDir, 'ddragon')
  }

  getStatus(): DataStatus {
    return this.status
  }

  getChampions(): ChampionSummary[] {
    return this.champions
  }

  private setStatus(patch: Partial<DataStatus>): void {
    this.status = { ...this.status, ...patch }
    this.onStatus(this.status)
  }

  /** Carrega do cache e só baixa de novo se o TTL venceu (ou se `force`). */
  sync(force = false): Promise<DataStatus> {
    this.syncing ??= this.doSync(force).finally(() => {
      this.syncing = null
    })
    return this.syncing
  }

  private async doSync(force: boolean): Promise<DataStatus> {
    this.setStatus({ syncing: true, error: null })
    const meta = await this.readMeta()

    try {
      if (meta && (await this.hasAllFiles(meta.version))) {
        await this.loadFromDisk(meta)
        const fresh = Date.now() - meta.lastSync < this.getTtlHours() * 3_600_000
        if (fresh && !force) return this.finish()
      }

      const versions = (await this.fetchJson(`${BASE}/api/versions.json`)) as string[]
      const latest = versions[0]
      if (!latest) throw new Error('Lista de versões vazia')

      if (!meta || meta.version !== latest || !(await this.hasAllFiles(latest))) {
        await this.downloadVersion(latest)
      }
      const newMeta = { version: latest, lastSync: Date.now() }
      await this.writeJson(join(this.root, 'meta.json'), newMeta)
      await this.loadFromDisk(newMeta)
      await this.pruneOldVersions(latest)
      return this.finish()
    } catch (e) {
      // Sem internet ou Data Dragon fora do ar: segue com o cache que houver.
      const msg = this.champions.length
        ? `Sem atualização (usando cache): ${(e as Error).message}`
        : `Falha ao baixar dados do patch: ${(e as Error).message}`
      return this.finish(msg)
    }
  }

  private async finish(error: string | null = null): Promise<DataStatus> {
    this.setStatus({ syncing: false, error, cacheBytes: await dirSize(this.root) })
    return this.status
  }

  private async downloadVersion(version: string): Promise<void> {
    const dir = join(this.root, version, 'data')
    await mkdir(dir, { recursive: true })
    await Promise.all(
      DATA_FILES.map(async (f) => {
        const json = await this.fetchJson(`${BASE}/cdn/${version}/data/${LANGUAGE}/${f}.json`)
        await this.writeJson(join(dir, `${f}.json`), json)
      }),
    )
  }

  private async loadFromDisk(meta: Meta): Promise<void> {
    const champ = (await this.readData(meta.version, 'champion')) as {
      data: Record<string, { id: string; key: string; name: string; title: string; tags: string[]; image: { full: string }; info: ChampionSummary['info'] }>
    }
    const items = (await this.readData(meta.version, 'item')) as { data: Record<string, unknown> }
    this.champions = Object.values(champ.data)
      .map((c) => ({ id: c.id, key: c.key, name: c.name, title: c.title, tags: c.tags, image: c.image.full, info: c.info }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    this.setStatus({
      version: meta.version,
      lastSync: meta.lastSync,
      championCount: this.champions.length,
      itemCount: Object.keys(items.data).length,
    })
  }

  private staticCache: StaticData | null = null

  /** Itens, feitiços e runas do patch atual, enxutos para a interface e os motores. */
  async getStatic(): Promise<StaticData | null> {
    const version = this.status.version
    if (!version) return null
    if (this.staticCache?.version === version) return this.staticCache
    try {
      const [items, spells, runes, champs] = (await Promise.all([
        this.readData(version, 'item'),
        this.readData(version, 'summoner'),
        this.readData(version, 'runesReforged'),
        this.readData(version, 'champion').catch(() => null),
      ])) as [
        {
          data: Record<
            string,
            {
              name: string
              gold: { total: number; purchasable?: boolean }
              image: { full: string }
              tags: string[]
              description: string
              from?: string[]
              maps?: Record<string, boolean>
              stats?: Record<string, number>
            }
          >
        },
        { data: Record<string, { key: string; name: string; image: { full: string } }> },
        { id: number; name: string; icon: string; slots: { runes: { id: number; name: string; icon: string }[] }[] }[],
        { data: Record<string, { key: string; stats?: Record<string, number> }> } | null,
      ]
      const out: StaticData = { version, items: {}, spells: {}, runes: {}, abilities: {}, runeStyle: {}, champStats: {} }
      for (const c of Object.values(champs?.data ?? {})) {
        const st = c.stats
        if (!st) continue
        out.champStats![c.key] = {
          range: Number(st.attackrange) || 0,
          ad: Number(st.attackdamage) || 0,
          adPerLevel: Number(st.attackdamageperlevel) || 0,
          as: Number(st.attackspeed) || 0,
          asPerLevel: Number(st.attackspeedperlevel) || 0,
        }
      }
      for (const [id, it] of Object.entries(items.data)) {
        // Marca anti-cura e letalidade pela descrição (não existe tag para isso no Data Dragon).
        const tags = [...it.tags]
        if (/Feridas? Dolorosas?|Ferimentos?|Grievous/i.test(it.description)) tags.push('AntiHeal')
        if (/Letalidade|Lethality/i.test(it.description)) tags.push('Lethality')
        const st = it.stats ?? {}
        const stats = {
          ...(st.FlatPhysicalDamageMod ? { ad: st.FlatPhysicalDamageMod } : {}),
          ...(st.FlatMagicDamageMod ? { ap: st.FlatMagicDamageMod } : {}),
          ...(st.PercentAttackSpeedMod ? { as: Math.round(st.PercentAttackSpeedMod * 100) } : {}),
          ...(st.FlatCritChanceMod ? { crit: Math.round(st.FlatCritChanceMod * 100) } : {}),
          ...(st.FlatHPPoolMod ? { hp: st.FlatHPPoolMod } : {}),
          ...(st.FlatMPPoolMod ? { mana: st.FlatMPPoolMod } : {}),
          ...(st.FlatArmorMod ? { armor: st.FlatArmorMod } : {}),
          ...(st.FlatSpellBlockMod ? { mr: st.FlatSpellBlockMod } : {}),
          ...(st.PercentLifeStealMod ? { lifesteal: Math.round(st.PercentLifeStealMod * 100) } : {}),
          ...describedStats(it.description),
        }
        out.items[id] = {
          name: it.name,
          gold: it.gold.total,
          image: it.image.full,
          tags,
          from: (it.from ?? []).map(Number),
          stats,
          sr: it.gold.purchasable !== false && it.maps?.['11'] !== false,
        }
      }
      for (const sp of Object.values(spells.data)) out.spells[sp.key] = { name: sp.name, image: sp.image.full }
      for (const style of Array.isArray(runes) ? runes : []) {
        out.runes[style.id] = { name: style.name, icon: style.icon }
        for (const slot of style.slots)
          for (const r of slot.runes) {
            out.runes[r.id] = { name: r.name, icon: r.icon }
            out.runeStyle![r.id] = style.id
          }
      }
      this.staticCache = out
      return out
    } catch {
      return null
    }
  }

  private champFiles = new Map<string, Promise<ChampionFile | null>>()

  /** Arquivo completo de um campeão (baixado sob demanda e guardado no cache do patch). */
  private championFile(championId: string): Promise<ChampionFile | null> {
    const version = this.status.version
    if (!version || !/^[A-Za-z0-9]+$/.test(championId)) return Promise.resolve(null)
    const cacheKey = `${version}/${championId}`
    let p = this.champFiles.get(cacheKey)
    if (!p) {
      p = (async () => {
        const file = join(this.root, version, 'champion', `${championId}.json`)
        let json: ChampionFile
        try {
          json = JSON.parse(await readFile(file, 'utf8'))
        } catch {
          json = (await this.fetchJson(`${BASE}/cdn/${version}/data/${LANGUAGE}/champion/${championId}.json`)) as ChampionFile
          await this.writeJson(file, json)
        }
        return json
      })().catch(() => {
        this.champFiles.delete(cacheKey)
        return null
      })
      this.champFiles.set(cacheKey, p)
    }
    return p
  }

  /** Habilidades (Q, W, E, R) de um campeão, baixadas sob demanda e guardadas no cache do patch. */
  async abilities(championId: string): Promise<{ key: string; name: string; image: string }[]> {
    const json = await this.championFile(championId)
    const spells = json?.data[championId]?.spells ?? []
    return spells.slice(0, 4).map((sp, i) => ({ key: 'QWER'[i], name: sp.name, image: sp.image.full }))
  }

  async passive(championId: string): Promise<{ name: string; image: string } | null> {
    const p = (await this.championFile(championId))?.data[championId]?.passive
    return p ? { name: p.name, image: p.image.full } : null
  }

  /** Valor de um efeito de habilidade no rank 1 (ex.: requisitos de evolução da Kai'Sa). */
  async spellEffect(championId: string, spell: number, effect: number): Promise<number | null> {
    const json = await this.championFile(championId)
    const v = json?.data[championId]?.spells?.[spell]?.effect?.[effect]?.[0]
    return typeof v === 'number' && Number.isFinite(v) ? v : null
  }

  /** Lê um arquivo de dados do patch atual (usado pelos motores das próximas fases). */
  async readData(version: string, file: DataFile): Promise<unknown> {
    return JSON.parse(await readFile(join(this.root, version, 'data', `${file}.json`), 'utf8'))
  }

  private async hasAllFiles(version: string): Promise<boolean> {
    try {
      await Promise.all(DATA_FILES.map((f) => stat(join(this.root, version, 'data', `${f}.json`))))
      return true
    } catch {
      return false
    }
  }

  private async readMeta(): Promise<Meta | null> {
    try {
      const m = JSON.parse(await readFile(join(this.root, 'meta.json'), 'utf8')) as Meta
      return typeof m.version === 'string' ? m : null
    } catch {
      return null
    }
  }

  private async pruneOldVersions(keep: string): Promise<void> {
    const entries = await readdir(this.root, { withFileTypes: true }).catch(() => [])
    for (const e of entries) {
      if (e.isDirectory() && /^\d+\.\d+\.\d+$/.test(e.name) && e.name !== keep) {
        await rm(join(this.root, e.name), { recursive: true, force: true })
      }
    }
  }

  private async fetchJson(url: string): Promise<unknown> {
    const res = await this.fetcher(url)
    if (!res.ok) throw new Error(`HTTP ${res.status} em ${url}`)
    return res.json()
  }

  private async writeJson(file: string, data: unknown): Promise<void> {
    await mkdir(dirname(file), { recursive: true })
    const tmp = `${file}.tmp`
    await writeFile(tmp, JSON.stringify(data), 'utf8')
    await rename(tmp, file)
  }

  /**
   * Serve uma imagem do CDN com cache em disco. `cdnPath` é o caminho depois de /cdn/,
   * ex.: "15.1.1/img/champion/Azir.png" ou "img/perk-images/Styles/Domination/...".
   */
  async getImage(cdnPath: string): Promise<{ body: Buffer; type: string } | null> {
    const safe = sanitizeCdnPath(cdnPath)
    if (!safe) return null
    const file = join(this.root, 'cdn', ...safe.split('/'))
    try {
      return { body: await readFile(file), type: mimeFor(file) }
    } catch {
      // ainda não está no cache
    }
    const res = await this.fetcher(`${BASE}/cdn/${safe}`)
    if (!res.ok) return null
    const body = Buffer.from(await res.arrayBuffer())
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, body)
    return { body, type: mimeFor(file) }
  }
}

/** Só aceita caminhos simples de imagem, sem "..", para não sair da pasta de cache. */
export function sanitizeCdnPath(p: string): string | null {
  const decoded = decodeURIComponent(p).replace(/^\/+/, '')
  if (!/^[A-Za-z0-9._\-/ ]+\.(png|jpg|jpeg|webp)$/i.test(decoded)) return null
  if (decoded.split('/').some((seg) => seg === '..' || seg === '.' || seg === '')) return null
  const n = normalize(decoded)
  if (n.startsWith('..') || n.includes(`..${sep}`)) return null
  return decoded
}

function mimeFor(file: string): string {
  if (file.endsWith('.jpg') || file.endsWith('.jpeg')) return 'image/jpeg'
  if (file.endsWith('.webp')) return 'image/webp'
  return 'image/png'
}

interface ChampionFile {
  data: Record<string, { passive?: { name: string; image: { full: string } }; spells: { name: string; image: { full: string }; effect?: (number[] | null)[] }[] }>
}

async function dirSize(dir: string): Promise<number> {
  let total = 0
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => [])
  for (const e of entries) {
    const p = join(dir, e.name)
    if (e.isDirectory()) total += await dirSize(p)
    else total += (await stat(p).catch(() => ({ size: 0 }))).size
  }
  return total
}
