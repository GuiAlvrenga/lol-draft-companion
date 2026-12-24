import type { ChampionSummary, DraftSlot, DraftState, GameMode, Lane, MatchRecord, PoolEntry } from '../../shared/types'
import { LANES } from '../../shared/types'
import { personalVs } from '../../shared/personal'
import {
  assignLanes,
  compXray,
  laneMatchups,
  metaCandidates,
  parseSession,
  poolCandidates,
  rank,
  scoreCandidate,
  suggestBans,
  type DraftContext,
  type LaneDistribution,
  type LcuChampSelectSession,
  type StatsView,
} from './draftEngine'
import { analyzeBotLane } from './botLane'
import { lolalyticsSlug, normalizeWr, type CounterTable, type LaneList, type MatchupStats, type TeamTable } from './providers/matchupStats'

/**
 * Liga a sessão da Seleção de Campeões (LCU) ao motor do Draft.
 *
 * A cada mudança: monta o 5v5 na hora (rotas + Raio-X) e, em seguida, busca as
 * estatísticas que faltam e recalcula as recomendações. Atualizações rápidas em
 * sequência são agrupadas, e resultados de uma sessão antiga são descartados.
 */

const ALL_LANES: Lane[] = LANES.map((l) => l.id)
const DEBOUNCE_MS = 200

export class DraftService {
  private session: LcuChampSelectSession | null = null
  private demo = false
  private enemyLaneOverrides = new Map<number, Lane>()
  private state: DraftState | null = null
  private generation = 0
  private timer: NodeJS.Timeout | null = null
  private dist: LaneDistribution = {}
  private mode: GameMode = 'SR'

  constructor(
    private readonly stats: MatchupStats,
    private readonly getChampions: () => ChampionSummary[],
    private readonly getPool: () => PoolEntry[],
    private readonly onState: (s: DraftState | null) => void,
    private readonly getMatches: () => MatchRecord[] = () => [],
  ) {}

  getState(): DraftState | null {
    return this.state
  }

  /** Chamado pela LCU. Durante a simulação, ignora sessões reais vazias. */
  setSession(raw: unknown | null): void {
    // ARAM (banco de campeões) não tem rotas nem draft: não há o que recomendar.
    if (raw && (raw as { benchEnabled?: boolean }).benchEnabled) raw = null
    if (raw) this.demo = false
    else if (this.demo) return
    this.applySession(raw as LcuChampSelectSession | null)
  }

  private applySession(s: LcuChampSelectSession | null): void {
    if (!s) {
      this.session = null
      this.enemyLaneOverrides.clear()
      this.generation++
      this.state = null
      this.onState(null)
      return
    }
    this.session = s
    this.schedule()
  }

  /** Modo da Seleção (pelo mapa da fila). ARAM e Arena não têm rotas nem matchups. */
  setMode(mode: GameMode): void {
    if (mode === this.mode) return
    this.mode = mode
    if (this.session) this.schedule(0)
  }

  setEnemyLane(cellId: number, lane: Lane | null): void {
    if (lane) {
      // A rota escolhida deixa de ser de outro inimigo que estava fixado nela.
      for (const [cell, l] of this.enemyLaneOverrides) if (l === lane) this.enemyLaneOverrides.delete(cell)
      this.enemyLaneOverrides.set(cellId, lane)
    } else this.enemyLaneOverrides.delete(cellId)
    this.schedule(0)
  }

  /** Recalcula (ex.: a pool ou o elo das estatísticas mudou). */
  refresh(): void {
    if (this.session) this.schedule(0)
  }

  async startDemo(): Promise<void> {
    this.demo = true
    this.enemyLaneOverrides.clear()
    this.applySession(await this.buildDemoSession())
  }

  stopDemo(): void {
    if (!this.demo) return
    this.demo = false
    this.applySession(null)
  }

  private schedule(delay = DEBOUNCE_MS): void {
    if (this.timer) clearTimeout(this.timer)
    this.timer = setTimeout(() => void this.compute(), delay)
  }

  private async compute(): Promise<void> {
    const session = this.session
    if (!session) return
    const gen = ++this.generation
    const champs = byKey(this.getChampions())
    const pool = this.getPool()

    if (this.mode !== 'SR' && !this.demo) {
      this.emit(simpleModeState(parseSession(session), this.mode, champs))
      return
    }

    // Rotas precisam da distribuição (5 listas, em cache depois da primeira vez).
    if (Object.keys(this.dist).length === 0) this.dist = await this.stats.laneDistribution()
    if (gen !== this.generation) return

    const parsed = parseSession(session)
    const allyLanes = assignLanes(
      parsed.allies,
      this.dist,
      new Map(parsed.allies.filter((a) => a.clientLane).map((a) => [a.cellId, a.clientLane!])),
    )
    const enemyFixed = new Map(parsed.enemies.filter((e) => e.clientLane).map((e) => [e.cellId, e.clientLane!]))
    for (const [cell, lane] of this.enemyLaneOverrides) enemyFixed.set(cell, lane)
    const enemyLanes = assignLanes(parsed.enemies, this.dist, enemyFixed)

    const me = parsed.allies.find((a) => a.cellId === parsed.myCellId)
    const myLane = allyLanes.get(parsed.myCellId) ?? null

    const allies: DraftSlot[] = parsed.allies.map((a) => ({
      cellId: a.cellId,
      championKey: a.championKey,
      hover: a.hover,
      lane: allyLanes.get(a.cellId) ?? null,
      laneFromOverride: false,
      laneFromClient: Boolean(a.clientLane),
      isMe: a.cellId === parsed.myCellId,
      isLaneOpponent: false,
      name: a.name,
    }))
    const enemies: DraftSlot[] = parsed.enemies.map((e) => {
      const lane = enemyLanes.get(e.cellId) ?? null
      return {
        cellId: e.cellId,
        championKey: e.championKey,
        hover: e.hover,
        lane,
        laneFromOverride: this.enemyLaneOverrides.has(e.cellId),
        laneFromClient: Boolean(e.clientLane),
        isMe: false,
        isLaneOpponent: Boolean(myLane && lane === myLane),
        name: e.name,
      }
    })

    const unavailable = new Set<string>([...parsed.allyBans, ...parsed.enemyBans])
    for (const s of [...allies, ...enemies]) if (s.championKey && !s.isMe && !(s.hover && enemies.includes(s))) unavailable.add(s.championKey)

    const ctx: DraftContext = { myCellId: parsed.myCellId, myLane, allies, enemies, unavailable, champs }
    const lockedAllyKeys = allies.filter((a) => a.championKey && (!a.hover || a.isMe)).map((a) => a.championKey!)
    const enemyKeys = enemies.filter((e) => e.championKey).map((e) => e.championKey!)

    // Só o seu desempenho contra o campeão; nada sobre quem está jogando.
    const personal = personalVs(this.getMatches())
    const laner = enemies.find((e) => e.isLaneOpponent && e.championKey && !e.hover)

    const base: DraftState = {
      opponentRecord: laner ? (personal[laner.championKey!] ?? null) : null,
      // Mantém a análise anterior enquanto recalcula (sem piscar).
      botLane: this.state?.botLane && this.state.botLane.me === me?.championKey ? this.state.botLane : null,
      active: true,
      demo: this.demo,
      mode: 'SR',
      phaseLabel: parsed.phaseLabel,
      timerEndsAt: parsed.timerEndsAt,
      myLane,
      myChampionKey: me?.championKey ?? null,
      allies,
      enemies,
      allyBans: parsed.allyBans,
      enemyBans: parsed.enemyBans,
      matchups: this.state?.matchups ?? [],
      focus: null,
      pool: this.state?.pool ?? [],
      meta: this.state?.meta ?? [],
      bans: this.state?.bans ?? [],
      xray: { ally: compXray(lockedAllyKeys, champs), enemy: compXray(enemyKeys, champs) },
      loadingStats: true,
      statsError: null,
      updatedAt: Date.now(),
    }
    this.emit(base)

    // Busca o que o motor vai precisar e depois calcula tudo de uma vez.
    const cache = new StatsCache()
    const poolCands = poolCandidates(pool, myLane, unavailable)
    const myList = myLane ? await this.stats.laneList(myLane) : null
    const metaCands = metaCandidates(myList, unavailable)
    const enemyLanesPresent = [...new Set(enemies.filter((e) => e.championKey && e.lane).map((e) => e.lane!))]
    const hasAllies = allies.some((a) => !a.isMe && a.championKey && !a.hover)

    const jobs: Promise<unknown>[] = []
    for (const lane of ALL_LANES) jobs.push(cache.loadList(this.stats, lane))
    const candidates = new Set([...poolCands.map((e) => e.championKey), ...metaCands])
    if (me?.championKey) candidates.add(me.championKey)
    if (myLane) {
      for (const key of candidates) {
        const slug = slugOf(champs, key)
        if (!slug) continue
        for (const vs of enemyLanesPresent) jobs.push(cache.loadCounters(this.stats, key, slug, myLane, vs))
        if (hasAllies) jobs.push(cache.loadTeam(this.stats, key, slug, myLane))
      }
      // Ban sugerido: counters da sua pool na sua rota.
      for (const e of pool.filter((p) => p.lanes.length === 0 || p.lanes.includes(myLane)).slice(0, 8)) {
        const slug = slugOf(champs, e.championKey)
        if (slug) jobs.push(cache.loadCounters(this.stats, e.championKey, slug, myLane, myLane))
      }
    }
    // Matchups de cada rota do time.
    for (const a of allies) {
      if (!a.championKey || !a.lane) continue
      const slug = slugOf(champs, a.championKey)
      if (slug) jobs.push(cache.loadCounters(this.stats, a.championKey, slug, a.lane, a.lane))
    }
    const botLaneP = analyzeBotLane({ myLane, myKey: me?.championKey ?? null, allies, enemies, unavailable }, this.stats, champs).catch(() => null)
    await Promise.allSettled(jobs)
    const botLane = await botLaneP
    if (gen !== this.generation) return

    const view = cache.view()
    const poolByKey = new Map(pool.map((e) => [e.championKey, e]))
    const poolRecs = rank(poolCands.map((e) => scoreCandidate(e.championKey, ctx, view, e)))
    const metaRecs = rank(metaCands.map((k) => scoreCandidate(k, ctx, view, null))).slice(0, 12)
    const matchups = laneMatchups(allies, enemies, view)

    // Foco: seu campeão (hover/travado) ou a melhor recomendação.
    const focusKey = me?.championKey ?? poolRecs[0]?.championKey ?? metaRecs[0]?.championKey ?? null
    let focus = myLane ? (matchups.find((m) => m.lane === myLane) ?? null) : null
    if (focus && focusKey && focus.allyKey !== focusKey) {
      // Ainda não travou: mostra a matchup do campeão em foco contra o oponente de lane.
      const fake = laneMatchups(
        allies.map((a) => (a.isMe ? { ...a, championKey: focusKey } : a)),
        enemies,
        view,
      ).find((m) => m.lane === myLane)
      focus = fake ?? focus
    } else if (!focus && myLane) {
      focus = { lane: myLane, allyKey: focusKey, enemyKey: null, wr: null, games: 0, verdict: 'UNKNOWN' }
    }
    if (focus && !focus.allyKey) focus = { ...focus, allyKey: focusKey }

    this.emit({
      ...base,
      matchups,
      focus,
      pool: poolRecs,
      meta: metaRecs,
      bans: suggestBans([...poolByKey.values()], myLane, view, unavailable, champs, 3, personal),
      botLane,
      loadingStats: false,
      statsError: this.stats.lastError,
      updatedAt: Date.now(),
    })
  }

  private emit(s: DraftState): void {
    this.state = s
    this.onState(s)
  }

  /** WR de referência (ajustado) da pool na rota principal de cada campeão. */
  async poolReference(): Promise<Record<string, { lane: Lane; wr: number; games: number }>> {
    const out: Record<string, { lane: Lane; wr: number; games: number }> = {}
    const pool = this.getPool()
    if (pool.length === 0) return out
    if (Object.keys(this.dist).length === 0) this.dist = await this.stats.laneDistribution()
    for (const e of pool) {
      const lane = e.lanes[0] ?? bestLane(this.dist[e.championKey])
      if (!lane) continue
      const list = await this.stats.laneList(lane)
      const row = list?.champions[e.championKey]
      if (list && row) out[e.championKey] = { lane, wr: Math.round(normalizeWr(row.wr, list.avgWr) * 10) / 10, games: row.games }
    }
    return out
  }

  /** Simulação para ver a tela de Draft sem estar numa fila. */
  private async buildDemoSession(): Promise<LcuChampSelectSession> {
    if (Object.keys(this.dist).length === 0) this.dist = await this.stats.laneDistribution()
    const pool = this.getPool()
    const champs = byKey(this.getChampions())
    const laneCount = new Map<Lane, number>()
    for (const e of pool) for (const l of e.lanes) laneCount.set(l, (laneCount.get(l) ?? 0) + (e.tier === 1 ? 3 : 1))
    const myLane = [...laneCount.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'MIDDLE'

    const taken = new Set<string>(pool.map((e) => e.championKey))
    const lists = Object.fromEntries(await Promise.all(ALL_LANES.map(async (l) => [l, await this.stats.laneList(l)] as const)))
    const pick = (lane: Lane): string => {
      const options = Object.entries(lists[lane]?.champions ?? {})
        .filter(([cid, e]) => e.pctLane >= 40 && !taken.has(cid) && champs[cid])
        .sort((a, b) => b[1].pr - a[1].pr)
        .slice(0, 10)
      const chosen = options[Math.floor(Math.random() * options.length)]?.[0] ?? Object.keys(champs).find((k) => !taken.has(k))!
      taken.add(chosen)
      return chosen
    }

    const positions: Record<Lane, string> = { TOP: 'top', JUNGLE: 'jungle', MIDDLE: 'middle', BOTTOM: 'bottom', UTILITY: 'utility' }
    const myCell = ALL_LANES.indexOf(myLane)
    const myHover = pool.filter((e) => e.lanes.includes(myLane)).sort((a, b) => a.tier - b.tier)[0]?.championKey
    const myTeam = ALL_LANES.map((lane, i) => ({
      cellId: i,
      championId: i === myCell || lane === 'UTILITY' ? 0 : Number(pick(lane)),
      championPickIntent: i === myCell ? Number(myHover ?? 0) : lane === 'UTILITY' ? Number(pick(lane)) : 0,
      assignedPosition: positions[lane],
    }))
    // Inimigos em ordem embaralhada e sem rota, como no cliente: a rota é inferida.
    const enemyLanes = [...ALL_LANES].sort(() => Math.random() - 0.5)
    const theirTeam = enemyLanes.map((lane, i) => ({
      cellId: 5 + i,
      championId: lane === 'UTILITY' && myLane !== 'UTILITY' ? 0 : Number(pick(lane)),
      assignedPosition: '',
    }))
    const banIds = Array.from({ length: 6 }, (_, i) => Number(pick(ALL_LANES[i % 5])))
    return {
      localPlayerCellId: myCell,
      myTeam,
      theirTeam,
      bans: { myTeamBans: banIds.slice(0, 3), theirTeamBans: banIds.slice(3) },
      actions: [[{ actorCellId: myCell, championId: Number(myHover ?? 0), completed: false, isAllyAction: true, isInProgress: true, type: 'pick' }]],
      timer: { phase: 'BAN_PICK', adjustedTimeLeftInPhase: 30_000 },
    }
  }
}

function byKey(list: ChampionSummary[]): Record<string, ChampionSummary> {
  return Object.fromEntries(list.map((c) => [c.key, c]))
}

function slugOf(champs: Record<string, ChampionSummary>, key: string): string | null {
  const c = champs[key]
  return c ? lolalyticsSlug(c.id) : null
}

function bestLane(d: Partial<Record<Lane, number>> | undefined): Lane | null {
  if (!d) return null
  return (Object.entries(d) as [Lane, number][]).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
}

/** Guarda as respostas já buscadas para o motor ler de forma síncrona. */
class StatsCache {
  private lists = new Map<Lane, LaneList | null>()
  private counters = new Map<string, CounterTable | null>()
  private teams = new Map<string, TeamTable | null>()

  async loadList(stats: MatchupStats, lane: Lane) {
    this.lists.set(lane, await stats.laneList(lane))
  }
  async loadCounters(stats: MatchupStats, key: string, slug: string, lane: Lane, vs: Lane) {
    const k = `${key}|${lane}|${vs}`
    if (this.counters.has(k)) return
    this.counters.set(k, null)
    this.counters.set(k, await stats.counters(slug, lane, vs))
  }
  async loadTeam(stats: MatchupStats, key: string, slug: string, lane: Lane) {
    const k = `${key}|${lane}`
    if (this.teams.has(k)) return
    this.teams.set(k, null)
    this.teams.set(k, await stats.team(slug, lane))
  }
  view(): StatsView {
    return {
      laneList: (lane) => this.lists.get(lane) ?? null,
      counters: (key, lane, vs) => this.counters.get(`${key}|${lane}|${vs}`) ?? null,
      team: (key, lane) => this.teams.get(`${key}|${lane}`) ?? null,
    }
  }
}

/** ARAM/Arena: só os times e o seu campeão (sem rotas, matchups nem recomendações). */
export function simpleModeState(parsed: ReturnType<typeof parseSession>, mode: GameMode, champs: ReturnType<typeof byKey>): DraftState {
  const slot = (a: (typeof parsed.allies)[number], isMe: boolean): DraftSlot => ({
    cellId: a.cellId,
    championKey: a.championKey,
    hover: a.hover,
    lane: null,
    laneFromOverride: false,
    laneFromClient: false,
    isMe,
    isLaneOpponent: false,
    name: a.name,
  })
  const allies = parsed.allies.map((a) => slot(a, a.cellId === parsed.myCellId))
  const enemies = parsed.enemies.map((e) => slot(e, false))
  const me = allies.find((a) => a.isMe)
  const lockedAllyKeys = allies.filter((a) => a.championKey && (!a.hover || a.isMe)).map((a) => a.championKey!)
  const enemyKeys = enemies.filter((e) => e.championKey).map((e) => e.championKey!)
  return {
    active: true,
    demo: false,
    mode,
    phaseLabel: parsed.phaseLabel,
    timerEndsAt: parsed.timerEndsAt,
    myLane: null,
    myChampionKey: me?.championKey ?? null,
    allies,
    enemies,
    allyBans: parsed.allyBans,
    enemyBans: parsed.enemyBans,
    matchups: [],
    focus: null,
    pool: [],
    meta: [],
    bans: [],
    xray: { ally: compXray(lockedAllyKeys, champs), enemy: compXray(enemyKeys, champs) },
    loadingStats: false,
    statsError: null,
    updatedAt: Date.now(),
  }
}
