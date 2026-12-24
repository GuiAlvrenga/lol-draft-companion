import type { Lane, MatchRecord } from '../../shared/types'
import { assignLanes, type LaneDistribution } from './draftEngine'

/**
 * Lê as suas partidas antigas do histórico do cliente do LoL para o seu
 * desempenho contra cada campeão. Guarda só campeões e os seus números:
 * nome, conta e elo dos outros jogadores não são lidos.
 */

export interface LcuGameSummary {
  gameId: number
  queueId: number
  gameCreation: number
  gameDuration: number
  participants?: { championId: number; teamId?: number }[]
}

export interface LcuGameDetail extends LcuGameSummary {
  participants: {
    participantId?: number
    championId: number
    teamId: number
    spell1Id?: number
    spell2Id?: number
    stats?: {
      win?: boolean
      kills?: number
      deaths?: number
      assists?: number
      totalMinionsKilled?: number
      neutralMinionsKilled?: number
      goldEarned?: number
      totalDamageDealtToChampions?: number
      visionScore?: number
      item0?: number
      item1?: number
      item2?: number
      item3?: number
      item4?: number
      item5?: number
      item6?: number
    }
  }[]
}

/** Normal, Solo/Duo, Às cegas, Flex e Rápida. */
export const SR_QUEUES = new Set([400, 420, 430, 440, 490])
const SMITE = 11
/** Menos que isso é remake. */
const MIN_DURATION_SEC = 300

export function toMatchRecord(g: LcuGameDetail, mine: { championId: number; teamId?: number }, dist: LaneDistribution): MatchRecord | null {
  if (!SR_QUEUES.has(g.queueId) || !(g.gameDuration >= MIN_DURATION_SEC) || !Array.isArray(g.participants)) return null
  const me = g.participants.find((p) => p.championId === mine.championId && (mine.teamId === undefined || p.teamId === mine.teamId))
  if (!me?.stats || typeof me.stats.win !== 'boolean') return null
  const lanesOf = (teamId: number, same: boolean) => {
    const team = g.participants.map((p, i) => ({ p, cellId: i })).filter((x) => (x.p.teamId === teamId) === same)
    const smiters = team.filter((x) => x.p.spell1Id === SMITE || x.p.spell2Id === SMITE)
    const fixed = new Map<number, Lane>(smiters.length === 1 ? [[smiters[0].cellId, 'JUNGLE']] : [])
    const lanes = assignLanes(team.map((x) => ({ cellId: x.cellId, championKey: String(x.p.championId) })), dist, fixed)
    return team.map((x) => ({ p: x.p, lane: lanes.get(x.cellId) ?? null }))
  }
  const allies = lanesOf(me.teamId, true)
  const lane = allies.find((x) => x.p === me)?.lane ?? null
  const enemy = lane ? lanesOf(me.teamId, false).find((x) => x.lane === lane) : undefined
  const partnerLane: Lane | null = lane === 'BOTTOM' ? 'UTILITY' : lane === 'UTILITY' ? 'BOTTOM' : null
  const ally = partnerLane ? allies.find((x) => x.lane === partnerLane) : undefined
  const st = me.stats
  const team = g.participants.filter((p) => p.teamId === me.teamId)
  const total = (f: (s: NonNullable<LcuGameDetail['participants'][number]['stats']>) => number | undefined) => team.reduce((a, p) => a + ((p.stats && f(p.stats)) || 0), 0)
  const share = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 1000) / 1000 : null)
  const damage = typeof st.totalDamageDealtToChampions === 'number' ? st.totalDamageDealtToChampions : null
  const items = [st.item0, st.item1, st.item2, st.item3, st.item4, st.item5].map((n) => Number(n) || 0).filter((n) => n > 0)
  return {
    at: g.gameCreation + g.gameDuration * 1000,
    gameId: g.gameId,
    queueId: g.queueId,
    championKey: String(me.championId),
    lane,
    enemyKey: enemy ? String(enemy.p.championId) : null,
    win: me.stats.win,
    kills: me.stats.kills ?? 0,
    deaths: me.stats.deaths ?? 0,
    assists: me.stats.assists ?? 0,
    cs: (me.stats.totalMinionsKilled ?? 0) + (me.stats.neutralMinionsKilled ?? 0),
    durationSec: g.gameDuration,
    mode: 'SR',
    buildLabel: null,
    items,
    allyKey: ally ? String(ally.p.championId) : null,
    gold: typeof st.goldEarned === 'number' ? st.goldEarned : null,
    damage,
    damageShare: damage === null ? null : share(damage, total((s) => s.totalDamageDealtToChampions)),
    killShare: share((st.kills ?? 0) + (st.assists ?? 0), total((s) => s.kills)),
    vision: typeof st.visionScore === 'number' ? st.visionScore : null,
  }
}

/** Busca as partidas que ainda não foram importadas (no máximo `limit` por vez, 4 de cada vez). */
export async function importMatches(a: {
  list: () => Promise<LcuGameSummary[]>
  detail: (gameId: number) => Promise<LcuGameDetail | null>
  dist: LaneDistribution
  known: Set<number>
  /** Ignora partidas anteriores a este momento (histórico apagado por você). */
  since: number
  limit?: number
}): Promise<MatchRecord[]> {
  if (!Object.keys(a.dist).length) return []
  const seen = new Set(a.known)
  const todo = (await a.list()).filter((g) => {
    if (!g?.gameId || seen.has(g.gameId) || !SR_QUEUES.has(g.queueId) || g.gameCreation < a.since || !g.participants?.[0]) return false
    seen.add(g.gameId)
    return true
  }).slice(0, a.limit ?? 60)
  const out: MatchRecord[] = []
  const worker = async () => {
    for (let g = todo.shift(); g; g = todo.shift()) {
      const d = await a.detail(g.gameId).catch(() => null)
      const rec = d ? toMatchRecord(d, g.participants![0], a.dist) : null
      if (rec) out.push(rec)
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()])
  return out.sort((x, y) => y.at - x.at)
}
