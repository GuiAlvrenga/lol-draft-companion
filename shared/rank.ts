import type { MatchRecord, RankSnapshot } from './types'

/**
 * Escada de PDL: cada divisão vale 100 PDL e cada elo, 400. Do Mestre para cima
 * não existe divisão e o PDL é contínuo. Assim dá para somar ganhos e perdas
 * mesmo quando você sobe ou cai de divisão.
 */
const TIERS = ['IRON', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'EMERALD', 'DIAMOND']
const APEX = ['MASTER', 'GRANDMASTER', 'CHALLENGER']
const DIVISIONS: Record<string, number> = { IV: 0, III: 1, II: 2, I: 3 }

export function ladderValue(s: RankSnapshot | null | undefined): number | null {
  if (!s) return null
  const tier = s.tier?.toUpperCase()
  if (APEX.includes(tier)) return TIERS.length * 400 + s.lp
  const t = TIERS.indexOf(tier)
  const d = DIVISIONS[s.division?.toUpperCase()]
  if (t < 0 || d === undefined) return null
  return t * 400 + d * 100 + s.lp
}

export function lpDelta(before: RankSnapshot | null | undefined, after: RankSnapshot | null | undefined): number | null {
  const a = ladderValue(before)
  const b = ladderValue(after)
  return a === null || b === null ? null : b - a
}

/** Valor da escada -> "Ouro II 44" (para o eixo do gráfico). */
export function ladderLabel(v: number): string {
  const r = Math.round(v)
  if (r >= TIERS.length * 400) return `Mestre+ ${r - TIERS.length * 400}`
  const t = Math.max(0, Math.floor(r / 400))
  const rest = r - t * 400
  const d = Math.min(3, Math.floor(rest / 100))
  return `${TIER_PT[TIERS[t]]} ${['IV', 'III', 'II', 'I'][d]} ${rest - d * 100}`
}

const TIER_PT: Record<string, string> = {
  IRON: 'Ferro',
  BRONZE: 'Bronze',
  SILVER: 'Prata',
  GOLD: 'Ouro',
  PLATINUM: 'Platina',
  EMERALD: 'Esmeralda',
  DIAMOND: 'Diamante',
  MASTER: 'Mestre',
  GRANDMASTER: 'Grão-Mestre',
  CHALLENGER: 'Desafiante',
}

export function rankLabel(s: RankSnapshot | null | undefined): string {
  if (!s) return '—'
  const tier = TIER_PT[s.tier?.toUpperCase()] ?? s.tier
  const apex = APEX.includes(s.tier?.toUpperCase())
  return `${tier}${apex ? '' : ` ${s.division}`} • ${s.lp} PDL`
}

export type LpDay = { day: string; label: string; value: number; delta: number; games: number; rank: string }

/** Um ponto por dia: onde você terminou o dia na escada de PDL e quanto ganhou ou perdeu. */
export function lpByDay(history: MatchRecord[], queue: 'SOLO' | 'FLEX'): LpDay[] {
  const withLp = history
    .filter((h) => h.lp?.queue === queue && h.lp.after && h.lp.delta !== null)
    .sort((a, b) => a.at - b.at)
  const days = new Map<string, LpDay>()
  for (const h of withLp) {
    const d = new Date(h.at)
    const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    const value = ladderValue(h.lp!.after)
    if (value === null) continue
    const cur = days.get(day) ?? { day, label: d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }), value, delta: 0, games: 0, rank: '' }
    cur.value = value
    cur.delta += h.lp!.delta ?? 0
    cur.games++
    cur.rank = rankLabel(h.lp!.after)
    days.set(day, cur)
  }
  return [...days.values()].slice(-30)
}


/** As últimas ranqueadas (Solo/Duo; sem nenhuma, Flex): onde você está e quanto ganhou ou perdeu nelas. */
export function recentLp(history: MatchRecord[], count = 10): { queue: 'SOLO' | 'FLEX'; rank: string; lp: number; delta: number; games: number; values: number[] } | null {
  for (const queue of ['SOLO', 'FLEX'] as const) {
    const list = history.filter((h) => h.lp?.queue === queue && h.lp.delta !== null && ladderValue(h.lp.after) !== null).sort((a, b) => a.at - b.at).slice(-count)
    const last = list.at(-1)?.lp?.after
    if (!last) continue
    const start = ladderValue(list[0].lp!.before)
    return {
      queue,
      rank: rankLabel(last).split(' • ')[0],
      lp: last.lp,
      delta: list.reduce((a, h) => a + (h.lp!.delta ?? 0), 0),
      games: list.length,
      values: [...(start === null ? [] : [start]), ...list.map((h) => ladderValue(h.lp!.after)!)],
    }
  }
  return null
}
