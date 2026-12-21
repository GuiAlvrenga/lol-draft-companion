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
    const tier = this.getTier()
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
        const raw = await this.limit(() => this.fetchJson({ ...params, tier }))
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
    const q = new URLSearchParams({ v: '1', queue: 'ranked', region: 'all', ...params })
    const res = await this.fetcher(`${BASE}?${q.toString()}`)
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
