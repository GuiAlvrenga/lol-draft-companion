import { describe, expect, it } from 'vitest'
import { recentLp } from '../shared/rank'
import type { MatchRecord, RankSnapshot } from '../shared/types'

const r = (tier: string, division: string, lp: number) => ({ tier, division, lp }) as RankSnapshot
const m = (at: number, queue: 'SOLO' | 'FLEX', before: RankSnapshot, after: RankSnapshot, delta: number) => ({ at, lp: { queue, before, after, delta } }) as unknown as MatchRecord

describe('PDL da página inicial', () => {
  const up = m(2, 'SOLO', r('GOLD', 'I', 90), r('PLATINUM', 'IV', 10), 20)
  const down = m(1, 'SOLO', r('GOLD', 'I', 95), r('GOLD', 'I', 90), -5)
  const flex = m(3, 'FLEX', r('SILVER', 'II', 0), r('SILVER', 'II', 20), 20)

  it('soma as últimas ranqueadas em ordem, mesmo mudando de elo', () => {
    expect(recentLp([flex, up, down])).toEqual({ queue: 'SOLO', rank: 'Platina IV', lp: 10, delta: 15, games: 2, values: [1595, 1590, 1610] })
    expect(recentLp([up, down], 1)).toMatchObject({ delta: 20, games: 1, values: [1590, 1610] })
  })

  it('sem Solo/Duo usa a Flex; sem ranqueada não mostra nada', () => {
    expect(recentLp([flex])).toMatchObject({ queue: 'FLEX', rank: 'Prata II', lp: 20 })
    expect(recentLp([{ at: 1 } as MatchRecord])).toBeNull()
  })
})
