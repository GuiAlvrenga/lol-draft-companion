import type { MatchRecord } from './types'

export type QueueFilter = 'ALL' | 'SOLO' | 'FLEX'

export interface DaySummary {
  day: number
  matches: MatchRecord[]
  wins: number
  losses: number
  /** Soma do PDL conhecido; null se nenhuma partida do dia tem PDL. */
  lp: number | null
}

export function queueOf(m: MatchRecord): 'SOLO' | 'FLEX' | null {
  return m.lp?.queue ?? (m.queueId === 420 ? 'SOLO' : m.queueId === 440 ? 'FLEX' : null)
}

export function summarizeMatches(matches: MatchRecord[]): Omit<DaySummary, 'day'> {
  const deltas = matches.map((m) => m.lp?.delta).filter((d): d is number => typeof d === 'number')
  return {
    matches,
    wins: matches.filter((m) => m.win === true).length,
    losses: matches.filter((m) => m.win === false).length,
    lp: deltas.length ? deltas.reduce((a, b) => a + b, 0) : null,
  }
}

/** Dias do mês (horário do computador), com as partidas de cada um. `lead` = casas vazias antes do dia 1 (domingo primeiro). */
export function monthCalendar(matches: MatchRecord[], year: number, month: number): { lead: number; days: DaySummary[]; total: Omit<DaySummary, 'day'> } {
  const inMonth = matches.filter((m) => {
    const d = new Date(m.at)
    return d.getFullYear() === year && d.getMonth() === month
  })
  const count = new Date(year, month + 1, 0).getDate()
  const days = Array.from({ length: count }, (_, i) => ({
    day: i + 1,
    ...summarizeMatches(inMonth.filter((m) => new Date(m.at).getDate() === i + 1).sort((a, b) => a.at - b.at)),
  }))
  return { lead: new Date(year, month, 1).getDay(), days, total: summarizeMatches(inMonth) }
}
