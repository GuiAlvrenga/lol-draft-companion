import { describe, expect, it } from 'vitest'
import type { ChampionSummary, OtpBuild, OtpPlayer, StaticData } from '../shared/types'
import { assembleBuilds, bestWinRate, compNeeds, popularBuild } from '../electron/services/buildVariants'
import { playerKind } from '../electron/services/providers/otpBuilds'

const B = (core: number[], situational: number[], keystone = 8005): OtpBuild => ({
  games: 100, winRate: 55,
  runes: { primaryStyleId: 8000, subStyleId: 8200, selectedPerkIds: [keystone, 9111, 9104, 8017, 8233, 8237, 5005, 5008, 5011] },
  spells: [4, 12], startItems: [1056, 2003], boots: 3020, coreItems: core, situational,
  skillPriority: ['W', 'Q', 'E'], skillOrder: Array(18).fill('Q'),
})
const P = (id: string, games: number, wr: number, build: OtpBuild, playRate = 0.8): OtpPlayer => ({
  id, kind: playerKind(playRate), playRate, proStreamer: null, vsComp: null, name: id, tag: '', alias: null,
  region: 'KR', tier: 'CHALLENGER', lp: 1000, games, winRate: wr, rank: 1, build,
})
const C = (id: string, key: string, tags: string[]): ChampionSummary => ({ id, key, name: id, title: '', tags, image: '', info: { attack: 5, defense: 5, magic: 5, difficulty: 5 } })
const sd = { version: 'x', spells: {}, runes: {}, abilities: {}, items: {
  '3157': { name: 'Zhonya', gold: 3250, image: '', tags: ['Armor', 'SpellDamage'] },
  '3115': { name: 'Nashor', gold: 3000, image: '', tags: ['SpellDamage'] },
  '4645': { name: 'Chama', gold: 3200, image: '', tags: ['SpellDamage'] },
  '6655': { name: 'Luden', gold: 2900, image: '', tags: ['SpellDamage'] },
} } as StaticData

const players = [
  P('a', 200, 52, B([6655, 3115, 4645], [3157])),
  P('b', 100, 60, B([3115, 6655, 3157], [4645], 8010)),
  P('c', 50, 58, B([3115, 4645, 6655], []), 0.2),
]

describe('buildVariants', () => {
  it('etiqueta Mono/Main/Especialista pela fração de partidas', () => {
    expect(playerKind(0.9)).toBe('Mono')
    expect(playerKind(0.4)).toBe('Main')
    expect(playerKind(0.1)).toBe('Especialista')
  })

  it('mais popular junta o que mais aparece', () => {
    const pop = popularBuild(players)!
    expect(pop.kind).toBe('Mais popular')
    expect(pop.build!.coreItems.slice(0, 2).sort()).toEqual([3115, 6655])
    expect(pop.build!.runes!.selectedPerkIds[0]).toBe(8005)
  })

  it('maior WR puxa amostras pequenas para 50%', () => {
    expect(bestWinRate(players)!.name).toBe('b')
  })

  it('marca a melhor build contra comp cheia de AD', () => {
    const enemies = [C('Zed', '238', ['Assassin']), C('Talon', '91', ['Assassin']), C('Draven', '119', ['Marksman']), C('Darius', '122', ['Fighter']), C('LeeSin', '64', ['Fighter'])]
    expect(compNeeds(enemies).label).toContain('AD')
    const list = assembleBuilds(players, { label: 'Minha', build: B([3115], []), savedAt: 1 }, enemies, sd)
    expect(list.map((p) => p.kind).slice(0, 3)).toEqual(['Favorita', 'Mais popular', 'Maior WR'])
    const best = list.find((p) => p.vsComp)
    expect(best?.vsComp).toMatch(/Melhor vs/)
    expect([...best!.build!.coreItems, ...best!.build!.situational]).toContain(3157)
  })
})

import { orderSpells } from '../shared/types'
describe('Flash na tecla certa', () => {
  it('coloca o Flash no D ou no F', () => {
    expect(orderSpells([4, 12], 'D')).toEqual([4, 12])
    expect(orderSpells([12, 4], 'D')).toEqual([4, 12])
    expect(orderSpells([4, 14], 'F')).toEqual([14, 4])
    expect(orderSpells([11, 6], 'D')).toEqual([11, 6])
  })
})
