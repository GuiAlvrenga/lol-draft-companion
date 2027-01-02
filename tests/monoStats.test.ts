import { describe, expect, it } from 'vitest'
import type { ChampionSummary, OtpBuild, OtpPlayer, StaticData } from '../shared/types'
import { buildStats, monoSummaries, situationalHints } from '../electron/services/monoStats'
import type { MonoGame } from '../electron/services/providers/monoGames'

const item = (name: string, gold: number, tags: string[] = []) => ({ name, gold, image: '', tags })
const sd = {
  version: 'x', spells: {}, abilities: {}, runes: {},
  items: { 1: item('A', 3000), 2: item('B', 3000), 3: item('C', 3000), 4: item('D', 3000), 9: item('Grevas', 1100, ['Boots']), 33: item('Lembrete', 3000, ['AntiHeal', 'ArmorPenetration']), 26: item('Anjo', 3200, ['Armor']), 50: item('Outro', 3000) },
} as unknown as StaticData
let n = 0
const game = (buys: [number, number][], o: Partial<MonoGame> = {}): MonoGame => ({ id: `g${n++}`, at: 0, lane: 'BOTTOM', win: true, enemies: { BOTTOM: '145' }, spells: [4, 21], skills: '', runes: { primaryStyleId: 1, subStyleId: 2, selectedPerkIds: [8008] }, buys, ...o })
const build = { runes: { primaryStyleId: 1, subStyleId: 2, selectedPerkIds: [8008] }, spells: [4, 21], boots: 9, coreItems: [1, 2], situational: [] } as unknown as OtpBuild

const games = [
  game([[1, 10], [9, 12], [2, 16], [3, 24]]),
  game([[1, 12], [9, 13], [2, 18], [3, 26]], { spells: [21, 4], win: false }),
  game([[1, 11], [2, 20], [3, 25]], { spells: [4, 7] }),
  game([[4, 11], [2, 17]], { win: false }),
  game([[1, 30]], { runes: { primaryStyleId: 1, subStyleId: 2, selectedPerkIds: [9999] } }),
]

describe('contas do detalhe da build', () => {
  it('conta cada item só nos jogos que seguiram os anteriores, com o minuto do meio', () => {
    const s = buildStats(build, games, games, true, sd)
    expect(s).toMatchObject({ games: 5, wins: 3, runeGames: 4 })
    expect(s.core).toEqual([{ id: 1, minute: 11, games: 3, of: 4 }, { id: 2, minute: 18, games: 3, of: 3 }])
    expect(s.next).toEqual({ id: 3, minute: 25, games: 3, of: 4 })
    // Com 2 jogos só, não dá para dizer o minuto.
    expect(s.boots).toEqual({ id: 9, minute: null, games: 2, of: 4 })
    // A ordem dos feitiços não importa.
    expect(s.spells.map((x) => x.games)).toEqual([4, 1])
  })

  it('sem ordem de compra, conta em quantos jogos o item foi feito', () => {
    const s = buildStats(build, games, games, false, sd)
    expect(s.core.map((x) => [x.games, x.of])).toEqual([[3, 4], [4, 4]])
    expect(s.next).toBeNull()
  })

  it('runa rara no recorte usa todas as partidas com ela, não os itens de outra runa', () => {
    const other = { runes: { primaryStyleId: 1, subStyleId: 2, selectedPerkIds: [9999] } }
    const s = buildStats(build, [games[0], ...[1, 2, 3].map(() => game([[4, 10]], other))], games, true, sd)
    expect(s.runeGames).toBe(1)
    expect(s.core[0]).toMatchObject({ id: 1, games: 3, of: 4 })
  })

  it('sem nenhuma partida não quebra', () => {
    expect(buildStats(build, [], [], true, sd)).toMatchObject({ games: 0, core: [{ games: 0, of: 0, minute: null }, { games: 0, of: 0 }], next: null })
  })

  it('resume cada Mono só no recorte', () => {
    const player = (id: string) => ({ id, name: id, alias: null, iconId: 7 }) as unknown as OtpPlayer
    const samples = [{ player: player('a'), games: [games[0], games[1]] }, { player: player('b'), games: [game([[4, 9]], { enemies: { BOTTOM: '1' } })] }]
    expect(monoSummaries(samples, 'BOTTOM', (g) => g.enemies.BOTTOM === '145', sd)).toEqual([{ id: 'a', name: 'a', iconId: 7, wins: 1, losses: 1, rune: 8008, spells: [4, 21], items: [1, 2, 3] }])
  })

  it('destaca o situacional que o time inimigo pede', () => {
    const c = (id: string, key: string, tags: string[]): ChampionSummary => ({ id, key, name: id, title: '', tags, image: '', info: { attack: 5, defense: 5, magic: 5, difficulty: 5 } })
    const out = situationalHints([50, 26, 33], [c('Soraka', '16', ['Support']), c('Jinx', '222', ['Marksman'])], sd)
    expect(out[0]).toEqual({ id: 33, hot: true, why: 'Nesta partida: Soraka cura' })
    expect(out.slice(1)).toEqual([{ id: 50, hot: false, why: null }, { id: 26, hot: false, why: 'contra quem pula em você' }])
  })
})
