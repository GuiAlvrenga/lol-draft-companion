import { describe, expect, it } from 'vitest'
import { buildReason, compAnswer, diffFromPopular, hasItemOrder } from '../shared/buildReasons'
import type { OtpPlayer, StaticData } from '../shared/types'

const item = (name: string, tags: string[] = []) => ({ name, gold: 3000, image: '', tags })
const sd = { version: '1', items: { 1: item('Gume'), 2: item('Furacão'), 3: item('Lembrete Mortal', ['AntiHeal']), 4: item('Dançarina') }, spells: {}, runes: {}, abilities: {} } as unknown as StaticData
const player = (o: Partial<OtpPlayer>, core: number[] = [1, 2], situational: number[] = []) =>
  ({ id: 'x', kind: 'Mono', playRate: 0.66, vsComp: null, name: 'Vzz', alias: null, region: 'EUW', tier: 'MASTER', games: 50, winRate: 60, build: { coreItems: core, situational }, ...o }) as unknown as OtpPlayer
const popular = player({ id: 'popular', kind: 'Mais popular', region: '10 Monos', tier: '' })
const ctx = { champ: 'Jinx', enemy: "Kai'Sa", players: [popular], sd }

describe('motivo de cada build', () => {
  it('diz o motivo conforme o tipo', () => {
    expect(buildReason(player({}), ctx)).toBe('Joga Jinx em 66% das partidas e começa por Gume.')
    expect(buildReason(popular, ctx)).toBe('Junta o que 10 Monos de Jinx mais usam.')
    expect(buildReason(player({ kind: 'Vs oponente' }), ctx)).toContain("contra Kai'Sa")
    expect(buildReason(player({ id: 'aram-pick', kind: 'Mais popular', region: 'ARAM', tier: '' }), ctx)).toBe('É a mais usada no ARAM.')
  })

  it('na Arena não fala de vitória', () => {
    for (const id of ['arena-pick', 'arena-second']) expect(buildReason(player({ id, kind: 'Mais popular', region: 'Arena', tier: '' }), ctx)).not.toMatch(/ganha|vit|%/i)
  })

  it('mostra o que muda da mais popular', () => {
    expect(diffFromPopular(player({}, [1, 4]), [popular])).toEqual({ enters: [4], leaves: [2] })
    expect(diffFromPopular(popular, [popular])).toBeNull()
  })

  it('cita o item só na build marcada como melhor contra a comp', () => {
    expect(compAnswer(player({ vsComp: 'Melhor vs cura alta' }, [1, 2], [3]), sd)).toBe('Tem Lembrete Mortal para jogar contra cura alta.')
    expect(compAnswer(player({}, [1, 2], [3]), sd)).toBeNull()
  })

  it('só numera os itens quando existe ordem de compra', () => {
    expect(hasItemOrder(player({}))).toBe(true)
    expect(hasItemOrder(popular)).toBe(false)
  })
})
