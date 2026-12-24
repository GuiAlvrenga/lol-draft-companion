import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { Lane, StatsTier } from '../../../shared/types'

/**
 * Estatísticas agregadas de elo alto vindas do Lolalytics (a1.lolalytics.com/mega).
 *
 * Endpoints usados (JSON público, sem chave):
 *   ep=list        -> por rota: win rate, pick rate e % de jogos de cada campeão naquela rota
 *   ep=counter     -> win rate de um campeão contra cada campeão de uma rota inimiga (vslane)
 *   ep=build-team  -> win rate de um campeão jogando junto com cada aliado, por rota
 *
 * Tudo é guardado em disco (userData/stats/<tier>/...) e reaproveitado até o TTL vencer.
 * Se a API mudar ou cair, as funções devolvem null e o Draft segue sem esse dado.
 */

type Fetcher = (url: string) => Promise<Response>

const BASE = 'https://a1.lolalytics.com/mega/'
/** Servidor do Lolalytics que responde as páginas de matchup ("vs"). */
const BASE_VS = 'https://a3.lolalytics.com/mega/'
const MAX_CONCURRENT = 4

export const LOLALYTICS_LANE: Record<Lane, string> = {
  TOP: 'top',
  JUNGLE: 'jungle',
  MIDDLE: 'middle',
  BOTTOM: 'bottom',
  UTILITY: 'support',
}

export interface LaneListEntry {
  wr: number
  pr: number
  /** % dos jogos deste campeão que são nesta rota. */
  pctLane: number
  games: number
}

export interface LaneList {
  avgWr: number
  champions: Record<string, LaneListEntry>
}

export interface CounterEntry {
  vsWr: number
  n: number
}

export interface CounterTable {
  avgWr: number
  /** Win rate geral do campeão consultado nesta rota. */
  wr: number
  vs: Record<string, CounterEntry>
}

/** Resumo de build do Lolalytics (summary.pick = mais jogada, summary.win = maior WR). */
export interface LolaSummary {
  skillpriority?: { id: string; n: number; wr: number }
  skillorder?: { id: number | string; n: number; wr: number }
  sums?: { ids: number[]; n: number; wr: number }
  runes?: { wr: number; n: number; page: { pri: number; sec: number }; set: { pri: number[]; sec: number[]; mod: number[] } }
  items?: {
    start?: { n: number; wr: number; set: number[] }
    item1?: { id: number; n: number; wr: number }
    item2?: { id: number; n: number; wr: number }
    item3?: { id: number; n: number; wr: number }
    item4?: { id: number; n: number; wr: number }[]
    item5?: { id: number; n: number; wr: number }[]
    item6?: { id: number; n: number; wr: number }[]
  }
}

export interface LolaBuildPage {
  wr: number
  n: number
  pick: LolaSummary | null
  win: LolaSummary | null
}

/** Página de matchup: build contra um campeão e win rate por duração da partida. */
export interface LolaMatchup extends LolaBuildPage {
  /** Jogos e vitórias por faixa de duração (1 = até 15 min … 7 = 40+ min). */
  time: Record<string, { games: number; wins: number }>
}

/** Página geral do campeão na rota: médias do elo, duração e itens por posição. */
export interface LolaOverview extends LolaMatchup {
  avgWr: number
  /** Médias por partida no elo: kills, deaths, assists, minions, jungleCS, gold… */
  stats: Record<string, number>
  /** Itens mais jogados em cada posição (1º, 2º, 3º item…). */
  slots: { slot: number; id: number; wr: number; pr: number; n: number }[]
  /** Core mais jogado e o de maior WR. */
  core: { set: number[]; wr: number; n: number } | null
  winCore: { set: number[]; wr: number; n: number } | null
}

/** Arena: conjuntos de 4 itens mais usados (jogos e 1º lugares). */
export interface ArenaSets {
  sets: { items: number[]; games: number; wins: number }[]
}

export interface TeamTable {
  /** Por rota aliada: win rate do campeão consultado jogando com cada aliado. */
  byLane: Partial<Record<Lane, Record<string, CounterEntry>>>
}

/** Slug usado pelo Lolalytics a partir do id do Data Dragon (ex.: "MonkeyKing" -> "wukong"). */
export function lolalyticsSlug(ddragonId: string): string {
  if (ddragonId === 'MonkeyKing') return 'wukong'
  return ddragonId.toLowerCase()
}

/** Normaliza para a escala "50% = equilibrado", descontando a média do elo (no Esmeralda+ ela fica em ~51,6%). */
export function normalizeWr(wr: number, avgWr: number): number {
  return wr - (avgWr - 50)
}

class NoDataError extends Error {}

interface BuildFullRaw {
  header?: { wr?: number; n?: number }
  summary?: { pick?: LolaSummary; win?: LolaSummary }
  sidebar?: {
    time?: { time?: Record<string, number>; timeWin?: Record<string, number> }
    stats?: { stats?: [string, number, number, ...unknown[]][] }
  }
  avgWr?: number
  [slot: `item${number}`]: unknown
}

function timeOf(r: BuildFullRaw): LolaMatchup['time'] {
  const t = r.sidebar?.time
  const time: LolaMatchup['time'] = {}
  for (const [k, games] of Object.entries(t?.time ?? {})) time[k] = { games: Number(games) || 0, wins: Number(t?.timeWin?.[k]) || 0 }
  return time
}

function coreOf(sum: unknown): LolaOverview['core'] {
  const c = (sum as { items?: { core?: { set?: unknown; wr?: unknown; n?: unknown } } } | null)?.items?.core
  if (!c || !Array.isArray(c.set)) return null
  return { set: c.set.map(Number).filter((n) => n > 0), wr: Number(c.wr) || 0, n: Number(c.n) || 0 }
}

export function parseOverview(r: BuildFullRaw): LolaOverview {
  const page = parseBuildPage(r)
  const stats: Record<string, number> = {}
  for (const row of r.sidebar?.stats?.stats ?? []) if (Array.isArray(row) && typeof row[0] === 'string') stats[row[0]] = Number(row[2]) || 0
  const slots: LolaOverview['slots'] = []
  for (let slot = 1; slot <= 5; slot++) {
    const rows = r[`item${slot}`]
    if (!Array.isArray(rows)) continue
    for (const row of rows.slice(0, 3)) {
      if (!Array.isArray(row)) continue
      const [id, wr, pr, n] = row.map(Number)
      if (id > 0) slots.push({ slot, id, wr, pr, n })
    }
  }
  return { ...page, time: timeOf(r), avgWr: Number(r.avgWr) || 50, stats, slots, core: coreOf(r.summary?.pick), winCore: coreOf(r.summary?.win) }
}

function parseBuildPage(r: BuildFullRaw): LolaBuildPage {
  if (!r?.header || !r.summary) throw new Error('resposta sem "summary"')
  return { wr: Number(r.header.wr) || 0, n: Number(r.header.n) || 0, pick: r.summary.pick ?? null, win: r.summary.win ?? null }
}

export class MatchupStats {
  private readonly memory = new Map<string, Promise<unknown>>()
  private active = 0
  private queue: (() => void)[] = []
  lastError: string | null = null

  constructor(
    private readonly cacheDir: string,
    private readonly fetcher: Fetcher,
    private readonly getTier: () => StatsTier,
    private readonly getTtlHours: () => number,
  ) {}

  /** Lista da rota: base para "Meta Geral", WR de referência e inferência de rotas. */
  laneList(lane: Lane): Promise<LaneList | null> {
    return this.cached(`list_${LOLALYTICS_LANE[lane]}`, { ep: 'list', lane: LOLALYTICS_LANE[lane] }, (raw) => {
      const r = raw as { avgWr: number; cid: Record<string, { wr: number; pr: number; pctLane: number; games: number }> }
      if (!r?.cid) throw new Error('resposta sem "cid"')
      const champions: Record<string, LaneListEntry> = {}
      for (const [cid, e] of Object.entries(r.cid)) {
        champions[cid] = { wr: Number(e.wr), pr: Number(e.pr), pctLane: Number(e.pctLane), games: Number(e.games) }
      }
      return { avgWr: Number(r.avgWr) || 50, champions }
    })
  }

  /** Win rate de `slug` jogando em `lane` contra cada campeão da rota inimiga `vsLane`. */
  counters(slug: string, lane: Lane, vsLane: Lane): Promise<CounterTable | null> {
    const l = LOLALYTICS_LANE[lane]
    const v = LOLALYTICS_LANE[vsLane]
    return this.cached(`counter_${slug}_${l}_${v}`, { ep: 'counter', c: slug, lane: l, vslane: v }, (raw) => {
      const r = raw as { stats?: { avgWr: number; wr: string | number }; counters?: { cid: number; vsWr: number; n: number }[] }
      if (!r?.stats || !Array.isArray(r.counters)) throw new Error('resposta sem "counters"')
      const vs: Record<string, CounterEntry> = {}
      for (const c of r.counters) vs[String(c.cid)] = { vsWr: Number(c.vsWr), n: Number(c.n) }
      return { avgWr: Number(r.stats.avgWr) || 50, wr: Number(r.stats.wr), vs }
    })
  }

  /** Sinergia: win rate de `slug` em `lane` jogando com cada aliado, por rota do aliado. */
  team(slug: string, lane: Lane): Promise<TeamTable | null> {
    const l = LOLALYTICS_LANE[lane]
    return this.cached(`team_${slug}_${l}`, { ep: 'build-team', c: slug, lane: l }, (raw) => {
      const r = raw as { team_h?: string[]; team?: Record<string, (number | string)[][]> }
      if (!r?.team) throw new Error('resposta sem "team"')
      const h = r.team_h ?? ['id', 'wr', 'd1', 'd2', 'pr', 'n']
      const iId = h.indexOf('id')
      const iWr = h.indexOf('wr')
      const iN = h.indexOf('n')
      const byLane: TeamTable['byLane'] = {}
      for (const [lane, lolaLane] of Object.entries(LOLALYTICS_LANE) as [Lane, string][]) {
        const rows = r.team[lolaLane]
        if (!Array.isArray(rows)) continue
        const map: Record<string, CounterEntry> = {}
        for (const row of rows) map[String(row[iId])] = { vsWr: Number(row[iWr]), n: Number(row[iN]) }
        byLane[lane] = map
      }
      return { byLane }
    })
  }

  /** Build e duração de `slug` (na `lane`) contra `vsSlug` na mesma rota (servidor de matchups). */
  matchup(slug: string, lane: Lane, vsSlug: string): Promise<LolaMatchup | null> {
    const l = LOLALYTICS_LANE[lane]
    return this.cached(`vs_${slug}_${l}_${vsSlug}`, { __host: BASE_VS, ep: 'build-full', c: slug, lane: l, vs: vsSlug, vslane: l }, (raw) => {
      const r = raw as BuildFullRaw
      return { ...parseBuildPage(r), time: timeOf(r) }
    })
  }

  /** Página geral de `slug` na `lane` (sem oponente). */
  overview(slug: string, lane: Lane): Promise<LolaOverview | null> {
    const l = LOLALYTICS_LANE[lane]
    return this.cached(`overview_${slug}_${l}`, { ep: 'build-full', c: slug, lane: l }, (raw) => parseOverview(raw as BuildFullRaw))
  }

  /** Build de ARAM (sem rota; todos os elos). */
  aram(slug: string): Promise<LolaBuildPage | null> {
    return this.cached(`aram_${slug}`, { ep: 'build-full', c: slug, queue: 'aram', tier: 'all' }, (raw) => parseBuildPage(raw as BuildFullRaw))
  }

  /** Conjuntos de itens da Arena (todos os elos). */
  arena(slug: string): Promise<ArenaSets | null> {
    return this.cached(`arena_${slug}`, { ep: 'arena-itemset', c: slug, queue: 'arena', tier: 'all' }, (raw) => {
      const r = raw as { itemSets?: Record<string, [string, number, number][]> }
      if (!r?.itemSets) throw new Error('resposta sem "itemSets"')
      const rows = r.itemSets.itemSet4 ?? Object.values(r.itemSets).flat()
      const sets = rows
        .filter((row) => Array.isArray(row) && typeof row[0] === 'string')
        .map(([ids, games, wins]) => ({ items: ids.split('_').map(Number).filter((n) => n > 0), games: Number(games) || 0, wins: Number(wins) || 0 }))
        .sort((a, b) => b.games - a.games)
      return { sets }
    })
  }

  /** Distribuição de rotas de todos os campeões (0-1), a partir das 5 listas. */
  async laneDistribution(): Promise<Record<string, Partial<Record<Lane, number>>>> {
    const lanes = Object.keys(LOLALYTICS_LANE) as Lane[]
    const lists = await Promise.all(lanes.map((l) => this.laneList(l)))
    const dist: Record<string, Partial<Record<Lane, number>>> = {}
    lists.forEach((list, i) => {
      if (!list) return
      for (const [cid, e] of Object.entries(list.champions)) (dist[cid] ??= {})[lanes[i]] = e.pctLane / 100
    })
    return dist
  }

  private cached<T>(name: string, params: Record<string, string>, parse: (raw: unknown) => T): Promise<T | null> {
    // ARAM/Arena não dependem do elo escolhido: ficam numa pasta própria.
    const tier = params.tier ?? this.getTier()
    const key = `${tier}/${name}`
    const hit = this.memory.get(key) as Promise<T | null> | undefined
    if (hit) return hit

    const p = (async (): Promise<T | null> => {
      const file = join(this.cacheDir, tier, `${name}.json`)
      const ttl = this.getTtlHours() * 3_600_000
      let stale: unknown = undefined
      try {
        const disk = JSON.parse(await readFile(file, 'utf8')) as { at: number; raw: unknown }
        if (Date.now() - disk.at < ttl) return parse(disk.raw)
        stale = disk.raw
      } catch {
        // sem cache
      }

      try {
        const raw = await this.limit(() => this.fetchJson({ tier, ...params }))
        const parsed = parse(raw)
        await this.writeCache(file, raw)
        this.lastError = null
        return parsed
      } catch (e) {
        // "Sem dados" é uma resposta válida (ex.: campeão nunca jogado nessa rota): fica em memória como null.
        if (e instanceof NoDataError) return null
        this.lastError = `Lolalytics: ${(e as Error).message}`
        this.memory.delete(key) // falha de rede/formato: tenta de novo na próxima vez
        if (stale !== undefined) {
          try {
            return parse(stale)
          } catch {
            return null
          }
        }
        return null
      }
    })()
    this.memory.set(key, p)
    return p
  }

  /** Esquece o cache em memória (ex.: ao trocar o elo ou apertar "Atualizar"). */
  clearMemory(): void {
    this.memory.clear()
  }

  private async fetchJson(params: Record<string, string>): Promise<unknown> {
    const { __host, ...rest } = params
    const q = new URLSearchParams({ v: '1', queue: 'ranked', region: 'all', ...rest })
    const res = await this.fetcher(`${__host ?? BASE}?${q.toString()}`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const json = (await res.json()) as { status?: number }
    if (json && typeof json === 'object' && 'status' in json && json.status === 404) throw new NoDataError()
    return json
  }

  private async writeCache(file: string, raw: unknown): Promise<void> {
    try {
      await mkdir(dirname(file), { recursive: true })
      const tmp = `${file}.tmp`
      await writeFile(tmp, JSON.stringify({ at: Date.now(), raw }), 'utf8')
      await rename(tmp, file)
    } catch {
      // cache é opcional
    }
  }

  private limit<T>(fn: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const run = () => {
        this.active++
        fn()
          .then(resolve, reject)
          .finally(() => {
            this.active--
            this.queue.shift()?.()
          })
      }
      if (this.active < MAX_CONCURRENT) run()
      else this.queue.push(run)
    })
  }
}
