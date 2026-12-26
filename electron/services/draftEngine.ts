import type {
  BanSuggestion,
  PersonalVs,
  PickSignal,
  ChampionSummary,
  CompXray,
  DraftSlot,
  Lane,
  MatchupInfo,
  MatchupVerdict,
  PoolEntry,
  Recommendation,
  ScoreBreakdown,
  SituationalCondition,
  Tier,
} from '../../shared/types'
import { CONDITIONS, LANES } from '../../shared/types'
import { traitsFor } from './championTraits'
import { normalizeWr, type CounterTable, type LaneList, type TeamTable } from './providers/matchupStats'
import { MIN_PERSONAL_GAMES } from '../../shared/personal'

/**
 * Motor do Draft: funções puras (sem rede), fáceis de testar.
 * O DraftService busca os dados e chama estas funções com tudo em memória.
 */

const ALL_LANES: Lane[] = LANES.map((l) => l.id)
const conditionLabel = Object.fromEntries(CONDITIONS.map((c) => [c.id, c.label])) as Record<SituationalCondition, string>

/** Quantos jogos uma estatística precisa para "valer metade". Amostras pequenas puxam para 50%. */
const SHRINK_GAMES = 300

// ---------------------------------------------------------------------------
// Sessão da Seleção de Campeões (formato da LCU)

export interface LcuChampSelectSession {
  localPlayerCellId: number
  myTeam: LcuCell[]
  theirTeam: LcuCell[]
  actions?: LcuAction[][]
  bans?: { myTeamBans?: number[]; theirTeamBans?: number[] }
  timer?: { phase?: string; adjustedTimeLeftInPhase?: number; isInfinite?: boolean }
}

export interface LcuCell {
  cellId: number
  championId: number
  championPickIntent?: number
  assignedPosition?: string
  gameName?: string
}

export interface LcuAction {
  actorCellId: number
  championId: number
  completed: boolean
  isAllyAction?: boolean
  isInProgress?: boolean
  type: string
}

export interface RawSlot {
  cellId: number
  championKey: string | null
  hover: boolean
  clientLane: Lane | null
  name: string | null
}

export interface ParsedSession {
  myCellId: number
  allies: RawSlot[]
  enemies: RawSlot[]
  allyBans: string[]
  enemyBans: string[]
  phaseLabel: string
  timerEndsAt: number | null
}

const POSITION_TO_LANE: Record<string, Lane> = {
  top: 'TOP',
  jungle: 'JUNGLE',
  middle: 'MIDDLE',
  mid: 'MIDDLE',
  bottom: 'BOTTOM',
  bot: 'BOTTOM',
  utility: 'UTILITY',
  support: 'UTILITY',
}

export function parseSession(s: LcuChampSelectSession, now = Date.now()): ParsedSession {
  const actions = (s.actions ?? []).flat()
  const allyCells = new Set(s.myTeam.map((c) => c.cellId))

  // Hover de um inimigo durante a vez dele (quando o cliente mostra).
  const enemyHover = new Map<number, number>()
  for (const a of actions) {
    if (a.type === 'pick' && !a.completed && a.isInProgress && a.championId > 0 && !allyCells.has(a.actorCellId)) {
      enemyHover.set(a.actorCellId, a.championId)
    }
  }

  const toSlot = (c: LcuCell, ally: boolean): RawSlot => {
    const locked = c.championId > 0 ? c.championId : 0
    const hoverId = ally ? (c.championPickIntent ?? 0) : (enemyHover.get(c.cellId) ?? 0)
    const id = locked || hoverId
    return {
      cellId: c.cellId,
      championKey: id > 0 ? String(id) : null,
      hover: !locked && hoverId > 0,
      clientLane: POSITION_TO_LANE[(c.assignedPosition ?? '').toLowerCase()] ?? null,
      name: c.gameName || null,
    }
  }

  const allyBans = new Set<string>((s.bans?.myTeamBans ?? []).filter((id) => id > 0).map(String))
  const enemyBans = new Set<string>((s.bans?.theirTeamBans ?? []).filter((id) => id > 0).map(String))
  for (const a of actions) {
    if (a.type !== 'ban' || !a.completed || a.championId <= 0) continue
    const ally = a.isAllyAction ?? allyCells.has(a.actorCellId)
    ;(ally ? allyBans : enemyBans).add(String(a.championId))
  }

  const phase = s.timer?.phase ?? ''
  const phaseLabel =
    phase === 'PLANNING' ? 'Declarando intenção' : phase === 'BAN_PICK' ? banOrPickLabel(actions) : phase === 'FINALIZATION' ? 'Finalização' : 'Seleção de Campeões'
  const left = s.timer?.adjustedTimeLeftInPhase
  return {
    myCellId: s.localPlayerCellId,
    allies: s.myTeam.map((c) => toSlot(c, true)),
    enemies: s.theirTeam.map((c) => toSlot(c, false)),
    allyBans: [...allyBans],
    enemyBans: [...enemyBans],
    phaseLabel,
    timerEndsAt: !s.timer?.isInfinite && typeof left === 'number' && left > 0 ? now + left : null,
  }
}

function banOrPickLabel(actions: LcuAction[]): string {
  const current = actions.find((a) => a.isInProgress)
  if (!current) return 'Picks e Bans'
  return current.type === 'ban' ? 'Fase de Bans' : 'Fase de Picks'
}

// ---------------------------------------------------------------------------
// Rotas

export type LaneDistribution = Record<string, Partial<Record<Lane, number>>>

/**
 * Distribui campeões nas rotas maximizando a chance conjunta (busca exaustiva, no máximo 5! combinações).
 * `fixed` tem prioridade (rota do cliente ou troca manual de Flex).
 */
export function assignLanes(
  slots: { cellId: number; championKey: string | null }[],
  dist: LaneDistribution,
  fixed: Map<number, Lane>,
): Map<number, Lane> {
  const result = new Map<number, Lane>()
  const used = new Set<Lane>()
  for (const s of slots) {
    const lane = fixed.get(s.cellId)
    if (lane && !used.has(lane)) {
      result.set(s.cellId, lane)
      used.add(lane)
    }
  }
  const free = ALL_LANES.filter((l) => !used.has(l))
  const todo = slots.filter((s) => s.championKey && !result.has(s.cellId))

  let best: { score: number; lanes: Lane[] } = { score: -Infinity, lanes: [] }
  const walk = (i: number, chosen: Lane[], score: number) => {
    if (i === todo.length) {
      if (score > best.score) best = { score, lanes: [...chosen] }
      return
    }
    for (const lane of free) {
      if (chosen.includes(lane)) continue
      const p = dist[todo[i].championKey!]?.[lane] ?? 0
      chosen.push(lane)
      walk(i + 1, chosen, score + Math.log(p + 0.005))
      chosen.pop()
    }
  }
  if (todo.length <= free.length) walk(0, [], 0)
  todo.forEach((s, i) => best.lanes[i] && result.set(s.cellId, best.lanes[i]))
  return result
}

// ---------------------------------------------------------------------------
// Raio-X da Comp

export function compXray(keys: string[], champs: Record<string, ChampionSummary>): CompXray {
  const list = keys.map((k) => champs[k]).filter(Boolean)
  const n = list.length
  if (n === 0) return { champions: 0, ad: 0, ap: 0, cc: 0, frontline: 0, lateGame: 0, style: '—', alerts: [] }

  let ad = 0
  let ap = 0
  let cc = 0
  let front = 0
  let late = 0
  const flags: Record<string, number> = {}
  for (const c of list) {
    const t = traitsFor(c)
    // Tanques causam menos dano: pesam menos na divisão AD/AP.
    const w = t.front >= 3 ? 0.5 : 1
    if (t.dmg === 'AD') ad += w
    else if (t.dmg === 'AP') ap += w
    else {
      ad += w / 2
      ap += w / 2
    }
    cc += t.cc
    front += t.front
    late += t.late
    for (const f of t.flags) flags[f] = (flags[f] ?? 0) + 1
  }

  const dmgTotal = ad + ap || 1
  const adPct = Math.round((ad / dmgTotal) * 100)
  const apPct = 100 - adPct
  // Referência de um time "completo" (5 campeões): 12 pontos de CC e 8 de frontline já é o máximo da barra.
  const scale = 5 / n
  const ccPct = clamp(Math.round(((cc * scale) / 12) * 100), 0, 100)
  const frontPct = clamp(Math.round(((front * scale) / 8) * 100), 0, 100)
  const latePct = clamp(Math.round((late / n / 3) * 100), 0, 100)

  const alerts: string[] = []
  if (n >= 3 && adPct >= 75) alerts.push('Precisa de AP')
  if (n >= 3 && apPct >= 75) alerts.push('Precisa de AD')
  if (n >= 3 && !list.some((c) => traitsFor(c).front >= 2)) alerts.push('Falta frontline')
  if (n >= 3 && cc / n < 1.4) alerts.push('Pouco controle de grupo')

  return { champions: n, ad: adPct, ap: apPct, cc: ccPct, frontline: frontPct, lateGame: latePct, style: compStyle(flags, late / n, cc / n), alerts }
}

function compStyle(flags: Record<string, number>, lateAvg: number, ccAvg: number): string {
  const styles: [string, number][] = [
    ['Dive', flags.dive ?? 0],
    ['Pick-off', flags.pick ?? 0],
    ['Poke', flags.poke ?? 0],
    ['Teamfight', (flags.engage ?? 0) + (ccAvg >= 2 ? 1 : 0)],
  ]
  const top = styles.filter(([, v]) => v >= 2).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([s]) => s)
  if (lateAvg >= 2) top.push('Scaling')
  else if (lateAvg <= 0.7) top.push('Early Game')
  return top.length ? top.slice(0, 2).join(' / ') : 'Equilibrada'
}

// ---------------------------------------------------------------------------
// Condições do Tier 3

export function conditionMet(
  cond: SituationalCondition,
  allyKeys: string[],
  enemyKeys: string[],
  champs: Record<string, ChampionSummary>,
): boolean {
  const ally = compXray(allyKeys, champs)
  const enemy = compXray(enemyKeys, champs)
  const enemyTraits = enemyKeys.map((k) => champs[k]).filter(Boolean).map(traitsFor)
  const allyTraits = allyKeys.map((k) => champs[k]).filter(Boolean).map(traitsFor)
  switch (cond) {
    case 'VS_FULL_AD':
      return enemy.champions >= 3 && enemy.ad >= 70
    case 'VS_FULL_AP':
      return enemy.champions >= 3 && enemy.ap >= 70
    case 'VS_AP_DIVE':
      return enemy.champions >= 2 && (enemyTraits.filter((t) => t.flags.includes('dive')).length >= 2 || (enemy.champions >= 3 && enemy.ap >= 60))
    case 'VS_TANKS':
      return enemyTraits.filter((t) => t.front >= 2).length >= 2
    case 'VS_HEAL':
      return enemyTraits.filter((t) => t.flags.includes('heal')).length >= 2
    case 'TEAM_NEEDS_AP':
      return ally.champions >= 2 && ally.ad >= 70
    case 'TEAM_NEEDS_AD':
      return ally.champions >= 2 && ally.ap >= 70
    case 'TEAM_NEEDS_FRONTLINE':
      return ally.champions >= 2 && !allyTraits.some((t) => t.front >= 2)
    case 'TEAM_NEEDS_CC':
      return ally.champions >= 2 && allyTraits.reduce((s, t) => s + t.cc, 0) / allyTraits.length < 1.5
  }
}

// ---------------------------------------------------------------------------
// Classificação de matchup (spec 5.1)

export function classifyMatchup(wr: number | null): MatchupVerdict {
  if (wr === null) return 'UNKNOWN'
  const r = Math.round(wr * 10) / 10
  if (r >= 52) return 'ALLY'
  if (r <= 48.4) return 'ENEMY'
  return 'SKILL'
}

// ---------------------------------------------------------------------------
// Pontuação

export interface StatsView {
  laneList(lane: Lane): LaneList | null
  counters(championKey: string, lane: Lane, vsLane: Lane): CounterTable | null
  team(championKey: string, lane: Lane): TeamTable | null
}

export interface DraftContext {
  myCellId: number
  myLane: Lane | null
  allies: DraftSlot[]
  enemies: DraftSlot[]
  unavailable: Set<string>
  champs: Record<string, ChampionSummary>
}

function shrink(wrNorm: number, n: number): number {
  return 50 + (wrNorm - 50) * (n / (n + SHRINK_GAMES))
}

function clamp(v: number, min = 0, max = 100): number {
  return Math.min(max, Math.max(min, v))
}

const WEIGHTS = { lane: 0.35, vsTeam: 0.25, comp: 0.25, meta: 0.15, enemyPartner: 0, myPartner: 0 }
/** Na rota de baixo, os dois suportes (ou ADCs) têm peso próprio. */
const BOT_WEIGHTS: typeof WEIGHTS = { lane: 0.3, vsTeam: 0.1, comp: 0.15, meta: 0.1, enemyPartner: 0.15, myPartner: 0.2 }

/** Os números que a tela compara entre os campeões da pool. */
export function pickSignals(championKey: string, ctx: DraftContext, stats: StatsView): PickSignal[] {
  const lane = ctx.myLane
  if (!lane) return []
  const partner: Lane | null = lane === 'BOTTOM' ? 'UTILITY' : lane === 'UTILITY' ? 'BOTTOM' : null
  const avg = stats.laneList(lane)?.avgWr ?? 50
  const team = stats.team(championKey, lane)
  const vs = (s: DraftSlot) => {
    const table = s.lane ? stats.counters(championKey, lane, s.lane) : null
    const e = table?.vs[s.championKey!]
    return table && e ? { wr: normalizeWr(e.vsWr, table.avgWr), n: e.n } : null
  }
  const withAlly = (s: DraftSlot) => {
    const e = s.lane ? team?.byLane[s.lane]?.[s.championKey!] : undefined
    return e ? { wr: normalizeWr(e.vsWr, avg), n: e.n } : null
  }
  const signal = (id: PickSignal['id'], slots: DraftSlot[], read: typeof vs): PickSignal => {
    const rows = slots.map(read).filter((r): r is { wr: number; n: number } => r !== null && Number.isFinite(r.wr) && r.n >= 30)
    return {
      id,
      keys: slots.map((s) => s.championKey!),
      wr: rows.length ? round1(rows.reduce((a, r) => a + r.wr, 0) / rows.length) : null,
      games: rows.reduce((a, r) => a + r.n, 0),
    }
  }
  const enemies = ctx.enemies.filter((s) => s.championKey)
  const allies = ctx.allies.filter((s) => s.championKey && !s.isMe)
  return [
    signal('lane', enemies.filter((s) => s.isLaneOpponent), vs),
    ...(partner
      ? [signal('enemyPartner', enemies.filter((s) => s.lane === partner), vs), signal('myPartner', allies.filter((s) => s.lane === partner), withAlly)]
      : []),
    signal('allies', allies.filter((s) => !s.hover), withAlly),
    signal('enemies', enemies, vs),
  ]
}

export function scoreCandidate(
  championKey: string,
  ctx: DraftContext,
  stats: StatsView,
  entry: PoolEntry | null,
): Recommendation {
  const lane = ctx.myLane
  const champ = ctx.champs[championKey]
  const reasons: string[] = []
  const breakdown: ScoreBreakdown = { comp: null, vsTeam: null, lane: null, meta: null, vsTeamDelta: null, laneWr: null, laneGames: 0, tierBonus: 0 }

  const allyKeys = ctx.allies.filter((s) => !s.isMe && s.championKey && !s.hover).map((s) => s.championKey!)
  const enemyKeys = ctx.enemies.filter((s) => s.championKey).map((s) => s.championKey!)

  if (lane) {
    // Meta: WR geral na rota.
    const list = stats.laneList(lane)
    const meta = list?.champions[championKey]
    let ownWr: number | null = null
    if (list && meta) {
      ownWr = meta.wr
      breakdown.meta = clamp(50 + (shrink(normalizeWr(meta.wr, list.avgWr), meta.games) - 50) * 6)
      if (meta.pctLane < 3) {
        breakdown.meta = clamp(breakdown.meta - 15)
        reasons.push('Pouco jogado nesta rota')
      }
    }

    // Lane e Vs Time.
    const deltas: number[] = []
    for (const enemy of ctx.enemies) {
      if (!enemy.championKey || !enemy.lane) continue
      const table = stats.counters(championKey, lane, enemy.lane)
      const e = table?.vs[enemy.championKey]
      if (!table || !e) continue
      const norm = normalizeWr(e.vsWr, table.avgWr)
      const adj = shrink(norm, e.n)
      deltas.push(adj - 50)
      if (enemy.isLaneOpponent) {
        breakdown.laneWr = round1(norm)
        breakdown.laneGames = e.n
        breakdown.lane = clamp(50 + (adj - 50) * 5)
        const opp = ctx.champs[enemy.championKey]?.name ?? 'oponente'
        if (adj >= 51) reasons.push(`Bom vs ${opp}`)
        else if (adj <= 49) reasons.push(`Sofre vs ${opp}`)
      }
    }
    if (deltas.length) {
      const avg = deltas.reduce((a, b) => a + b, 0) / deltas.length
      breakdown.vsTeamDelta = round1(avg)
      breakdown.vsTeam = clamp(50 + avg * 6)
    }

    // Comp: sinergia com aliados + o que falta no time.
    const team = stats.team(championKey, lane)
    const syn: number[] = []
    for (const ally of ctx.allies) {
      if (ally.isMe || !ally.championKey || ally.hover || !ally.lane) continue
      const e = team?.byLane[ally.lane]?.[ally.championKey]
      if (!e || ownWr === null) continue
      syn.push(shrink(50 + (e.vsWr - ownWr), e.n) - 50)
    }
    const gaps = gapBonus(champ, allyKeys, ctx.champs, reasons)
    if (syn.length || gaps !== 0) {
      const avg = syn.length ? syn.reduce((a, b) => a + b, 0) / syn.length : 0
      if (avg >= 1) reasons.push('Forte sinergia')
      breakdown.comp = clamp(50 + avg * 5 + gaps)
    }
  }

  const signals = pickSignals(championKey, ctx, stats)
  const partnerScore = (id: PickSignal['id']) => {
    const s = signals.find((x) => x.id === id)
    return s && s.wr !== null ? clamp(50 + (shrink(s.wr, s.games) - 50) * 5) : null
  }
  const parts = { ...breakdown, enemyPartner: partnerScore('enemyPartner'), myPartner: partnerScore('myPartner') }
  const weights = lane === 'BOTTOM' || lane === 'UTILITY' ? BOT_WEIGHTS : WEIGHTS

  // Combinação ponderada só dos componentes que têm dados.
  let total = 0
  let weight = 0
  for (const [k, w] of Object.entries(weights) as [keyof typeof WEIGHTS, number][]) {
    const v = parts[k]
    if (v === null) continue
    total += v * w
    weight += w
  }
  let score = weight ? total / weight : 50

  // Peso do tier pessoal (spec 5.2.4).
  let met: boolean | null = null
  if (entry) {
    if (entry.tier === 1) breakdown.tierBonus = 8
    else if (entry.tier === 2) breakdown.tierBonus = 3
    else {
      const conds = entry.conditions
      met = conds.length > 0 && conds.some((c) => conditionMet(c, allyKeys, enemyKeys, ctx.champs))
      breakdown.tierBonus = met ? 12 : -8
      const label = conds.map((c) => conditionLabel[c]).join(' / ')
      if (conds.length) reasons.unshift(met ? `${label} ✓` : `Aguardando: ${label}`)
    }
    score += breakdown.tierBonus
  }

  return {
    championKey,
    score: Math.round(clamp(score)),
    breakdown,
    tier: (entry?.tier ?? null) as Tier | null,
    reasons: [...new Set(reasons)].slice(0, 3),
    signals,
    conditionMet: met,
  }
}

function gapBonus(champ: ChampionSummary | undefined, allyKeys: string[], champs: Record<string, ChampionSummary>, reasons: string[]): number {
  if (!champ || allyKeys.length < 2) return 0
  const ally = compXray(allyKeys, champs)
  const t = traitsFor(champ)
  let bonus = 0
  if (ally.ad >= 70) {
    if (t.dmg === 'AP') (bonus += 15), reasons.push('Time precisa de AP')
    else if (t.dmg === 'AD' && t.front < 3) bonus -= 8
  }
  if (ally.ap >= 70) {
    if (t.dmg === 'AD') (bonus += 15), reasons.push('Time precisa de AD')
    else if (t.dmg === 'AP' && t.front < 3) bonus -= 8
  }
  const allyTraits = allyKeys.map((k) => champs[k]).filter(Boolean).map(traitsFor)
  if (!allyTraits.some((a) => a.front >= 2) && t.front >= 2) (bonus += 12), reasons.push('Traz frontline')
  if (allyTraits.reduce((s, a) => s + a.cc, 0) / allyTraits.length < 1.5 && t.cc >= 2) (bonus += 6), reasons.push('Traz CC')
  return bonus
}

function round1(v: number): number {
  return Math.round(v * 10) / 10
}

// ---------------------------------------------------------------------------
// Listas de candidatos

export function poolCandidates(pool: PoolEntry[], lane: Lane | null, unavailable: Set<string>): PoolEntry[] {
  const free = pool.filter((e) => !unavailable.has(e.championKey))
  if (!lane) return free
  return free.filter((e) => e.lanes.length === 0 || e.lanes.includes(lane))
}

/** Campeões mais jogados na rota (base da aba Meta Geral). */
export function metaCandidates(list: LaneList | null, unavailable: Set<string>, limit = 20): string[] {
  if (!list) return []
  return Object.entries(list.champions)
    .filter(([cid, e]) => e.pctLane >= 10 && e.games >= 1000 && !unavailable.has(cid))
    .sort((a, b) => b[1].pr - a[1].pr)
    .slice(0, limit)
    .map(([cid]) => cid)
}

export function rank(recs: Recommendation[]): Recommendation[] {
  return [...recs].sort((a, b) => b.score - a.score || (a.tier ?? 9) - (b.tier ?? 9))
}

// ---------------------------------------------------------------------------
// Ban sugerido

const TIER_WEIGHT: Record<Tier, number> = { 1: 1, 2: 0.6, 3: 0.3 }

/** Peso do seu histórico no ban: puxado para 50% com poucos jogos; negativo quando você costuma ganhar. */
function personalPain(p: PersonalVs | null): number {
  if (!p) return 0
  return (50 - ((p.wins + 2) / (p.games + 4)) * 100) * 0.4
}

/** Campeões que mais counteram a sua pool na sua rota, ponderados pelo quanto aparecem. */
export function suggestBans(
  pool: PoolEntry[],
  lane: Lane | null,
  stats: StatsView,
  unavailable: Set<string>,
  champs: Record<string, ChampionSummary>,
  limit = 3,
  /** O seu desempenho contra cada campeão: pesa a partir de 3 jogos. */
  personal: Record<string, PersonalVs> = {},
): BanSuggestion[] {
  if (!lane) return []
  const list = stats.laneList(lane)
  const mine = pool.filter((e) => e.lanes.length === 0 || e.lanes.includes(lane)).sort((a, b) => a.tier - b.tier).slice(0, 5)
  const poolKeys = new Set(pool.map((e) => e.championKey))
  const threat = new Map<string, { score: number; worst: { key: string; wr: number } | null }>()

  for (const entry of mine) {
    const table = stats.counters(entry.championKey, lane, lane)
    if (!table) continue
    for (const [cid, e] of Object.entries(table.vs)) {
      if (unavailable.has(cid) || poolKeys.has(cid)) continue
      const norm = normalizeWr(e.vsWr, table.avgWr)
      const pain = 50 - shrink(norm, e.n)
      if (pain <= 0) continue
      const t = threat.get(cid) ?? { score: 0, worst: null }
      t.score += pain * TIER_WEIGHT[entry.tier]
      if (!t.worst || norm < t.worst.wr) t.worst = { key: entry.championKey, wr: round1(norm) }
      threat.set(cid, t)
    }
  }

  const pr = (cid: string) => list?.champions[cid]?.pr ?? 0.5
  // Quem mais te dá trabalho entra na conta mesmo sem counterar a pool no geral.
  const own = (cid: string) => (personal[cid] && personal[cid].games >= MIN_PERSONAL_GAMES ? personal[cid] : null)
  for (const cid of Object.keys(personal)) if (own(cid) && !unavailable.has(cid) && !poolKeys.has(cid) && !threat.has(cid)) threat.set(cid, { score: 0, worst: null })
  const ranked = [...threat.entries()]
    .map(([cid, t]) => ({ cid, ...t, final: (t.score + personalPain(own(cid))) * Math.sqrt(Math.max(pr(cid), 0.1)) }))
    .filter((r) => r.final > 0)
  ranked.sort((a, b) => b.final - a.final)

  if (ranked.length === 0 && list) {
    // Sem pool na rota: bane o campeão mais forte e popular do meta.
    return Object.entries(list.champions)
      .filter(([cid, e]) => !unavailable.has(cid) && e.pctLane >= 10 && e.games >= 1000)
      .map(([cid, e]) => ({ cid, v: (normalizeWr(e.wr, list.avgWr) - 50) * Math.sqrt(e.pr) }))
      .sort((a, b) => b.v - a.v)
      .slice(0, limit)
      .map(({ cid }) => ({ championKey: cid, reason: 'Forte no meta da sua rota' }))
  }

  return ranked.slice(0, limit).map((r) => ({
    championKey: r.cid,
    personal: personal[r.cid] ? { wins: personal[r.cid].wins, losses: personal[r.cid].games - personal[r.cid].wins } : null,
    reason: own(r.cid)?.hard
      ? `Te dá trabalho${r.worst ? ` e countera ${champs[r.worst.key]?.name ?? 'sua pool'}` : ''}`
      : r.worst ? `Countera ${champs[r.worst.key]?.name ?? 'sua pool'} (${r.worst.wr.toFixed(1).replace('.', ',')}%)` : 'Você costuma perder para ele',
  }))
}

// ---------------------------------------------------------------------------
// Matchups do time todo

export function laneMatchups(allies: DraftSlot[], enemies: DraftSlot[], stats: StatsView): MatchupInfo[] {
  return ALL_LANES.map((lane) => {
    const ally = allies.find((s) => s.lane === lane && s.championKey)
    const enemy = enemies.find((s) => s.lane === lane && s.championKey)
    const info: MatchupInfo = { lane, allyKey: ally?.championKey ?? null, enemyKey: enemy?.championKey ?? null, wr: null, games: 0, verdict: 'UNKNOWN' }
    if (!ally?.championKey || !enemy?.championKey) return info
    const table = stats.counters(ally.championKey, lane, lane)
    const e = table?.vs[enemy.championKey]
    if (!table || !e) return info
    info.wr = round1(normalizeWr(e.vsWr, table.avgWr))
    info.games = e.n
    info.verdict = classifyMatchup(info.wr)
    return info
  })
}
