import { analyzeMatch, csPerMin } from './analysis'
import type { MatchRecord, WeeklyGoal, WeeklyGoalId } from './types'

/** Meta da semana: um alvo só, conferido em cada partida de Summoner's Rift. */

export const GOAL_DAYS = 7
export const GOAL_IDS: WeeklyGoalId[] = ['deaths10', 'cs', 'lane', 'lead', 'deaths']

const n1 = (v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

export function goalTitle(g: Pick<WeeklyGoal, 'id' | 'target'>): string {
  switch (g.id) {
    case 'deaths10':
      return g.target === 0 ? 'Nenhuma morte até os 10 min' : `No máximo ${g.target} ${g.target === 1 ? 'morte' : 'mortes'} até os 10 min`
    case 'cs':
      return `Chegar a ${n1(g.target)} CS/min`
    case 'lane':
      return 'Sair da lane empatado ou na frente'
    case 'lead':
      return 'Terminar com mais ouro que o oponente'
    case 'deaths':
      return `Morrer no máximo ${g.target} ${g.target === 1 ? 'vez' : 'vezes'} por partida`
  }
}

/** true = cumpriu; null = a partida não tem esse dado (não conta). */
export function goalMet(g: Pick<WeeklyGoal, 'id' | 'target'>, m: MatchRecord): boolean | null {
  if ((m.mode ?? 'SR') !== 'SR') return null
  const min = (v: number | null | undefined) => (typeof v === 'number' ? v >= g.target : null)
  const max = (v: number | null | undefined) => (typeof v === 'number' ? v <= g.target : null)
  switch (g.id) {
    case 'deaths10':
      return max(m.deaths10)
    case 'cs':
      return m.lane === 'UTILITY' ? null : min(Math.round(csPerMin(m) * 10) / 10)
    case 'lane':
      return min(m.goldDiff10)
    case 'lead':
      return min(m.goldDiff)
    case 'deaths':
      return max(m.deaths)
  }
}

export interface GoalProgress {
  /** Da mais antiga para a mais nova. */
  games: { at: number; met: boolean }[]
  met: number
  daysLeft: number
  over: boolean
}

export function goalProgress(g: WeeklyGoal, matches: MatchRecord[], now = Date.now()): GoalProgress {
  const end = g.since + GOAL_DAYS * 86_400_000
  const games = matches
    .filter((m) => m.at > g.since && m.at <= end)
    .map((m) => ({ at: m.at, met: goalMet(g, m) }))
    .filter((x): x is { at: number; met: boolean } => x.met !== null)
    .sort((a, b) => a.at - b.at)
  return { games, met: games.filter((x) => x.met).length, daysLeft: Math.max(0, Math.ceil((end - now) / 86_400_000)), over: now >= end }
}

/** O foco que mais se repetiu nas últimas 10 partidas (no empate, o mais recente). */
export function suggestGoal(matches: MatchRecord[], csTarget: number): Pick<WeeklyGoal, 'id' | 'target'> | null {
  const count = new Map<WeeklyGoalId, { n: number; target: number }>()
  const recent = matches.filter((m) => (m.mode ?? 'SR') === 'SR').slice(0, 10)
  for (const m of recent) {
    const g = analyzeMatch(m, matches, { enemyName: null, csTarget })?.focus?.goal
    if (!g) continue
    const c = count.get(g.id)
    if (c) c.n++
    else count.set(g.id, { n: 1, target: g.target })
  }
  let best: { id: WeeklyGoalId; n: number; target: number } | null = null
  for (const [id, c] of count) if (!best || c.n > best.n) best = { id, ...c }
  return best && { id: best.id, target: best.target }
}
