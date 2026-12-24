import { describe, expect, it } from 'vitest'
import { ladderLabel, ladderValue, lpByDay, lpDelta, rankLabel } from '../shared/rank'
import { modeFromMap, type MatchRecord, type StaticData } from '../shared/types'
import { arenaPlayers, buildLanePlan, laneTip, matchupPlayer, summaryToBuild } from '../electron/services/lolaBuild'
import { upcomingObjectives } from '../electron/services/threatEngine'
import type { LolaMatchup } from '../electron/services/providers/matchupStats'

const sd = {
  version: 'x',
  spells: {},
  runes: {},
  abilities: {},
  runeStyle: { '8005': 8000, '8473': 8400 },
  items: {
    '3115': { name: "Dente de Nashor", gold: 2900, image: '', tags: [] },
    '3020': { name: 'Sapatos do Feiticeiro', gold: 1100, image: '', tags: ['Boots'] },
    '4645': { name: 'Chama Sombria', gold: 2800, image: '', tags: [] },
    '3089': { name: 'Capuz da Morte', gold: 3600, image: '', tags: [] },
    '3157': { name: 'Ampulheta', gold: 3250, image: '', tags: [] },
  },
} as unknown as StaticData

// Recorte real da página de matchup do Lolalytics (Azir mid vs Syndra).
const summary = {
  skillpriority: { id: 'WQE', n: 1885, wr: 49.55 },
  skillorder: { id: 213224212141133, n: 1025, wr: 55.61 },
  sums: { ids: [4, 12], n: 1593, wr: 48.59 },
  runes: { wr: 49.14, n: 814, page: { pri: 0, sec: 3 }, set: { pri: [8005, 8009, 9104, 8017], sec: [8473, 8451], mod: [5005, 5008, 5001] } },
  items: {
    start: { n: 1948, wr: 49.18, set: [1056, 2003, 2003] },
    item1: { id: 3115, n: 1709, wr: 49.21 },
    item2: { id: 3020, n: 1293, wr: 51.66 },
    item3: { id: 4645, n: 1037, wr: 50.24 },
    item4: [{ id: 3089, n: 428, wr: 57.71 }, { id: 3157, n: 351, wr: 54.42 }],
    item5: [{ id: 3157, n: 141, wr: 61.7 }],
  },
}

const matchup: LolaMatchup = {
  wr: 49.24,
  n: 1986,
  pick: summary,
  win: null,
  time: {
    '1': { games: 30, wins: 15 },
    '2': { games: 167, wins: 81 },
    '3': { games: 295, wins: 141 },
    '4': { games: 595, wins: 290 },
    '5': { games: 559, wins: 272 },
    '6': { games: 240, wins: 128 },
    '7': { games: 100, wins: 51 },
  },
}

describe('builds do Lolalytics', () => {
  it('converte o resumo em build: runas, feitiços, botas separadas e skills até o 18', () => {
    const b = summaryToBuild(summary, { n: 1986, wr: 49.24 }, sd)!
    expect(b.runes).toEqual({ primaryStyleId: 8000, subStyleId: 8400, selectedPerkIds: [8005, 8009, 9104, 8017, 8473, 8451, 5005, 5008, 5001] })
    expect(b.spells).toEqual([4, 12])
    expect(b.startItems).toEqual([1056, 2003, 2003])
    expect(b.boots).toBe(3020)
    expect(b.coreItems).toEqual([3115, 4645, 3089])
    expect(b.situational).toEqual([3157])
    expect(b.skillPriority).toEqual(['W', 'Q', 'E'])
    expect(b.skillOrder.slice(0, 6)).toEqual(['W', 'Q', 'E', 'W', 'W', 'R'])
    expect(b.skillOrder).toHaveLength(18)
    expect(b.winRate).toBe(49.2)
  })

  it('sem o Data Dragon, usa a ordem das árvores do Lolalytics', () => {
    const b = summaryToBuild(summary, { n: 1, wr: 50 }, null)!
    expect(b.runes?.primaryStyleId).toBe(8000)
    expect(b.runes?.subStyleId).toBe(8400)
  })

  it('build "Vs oponente" só com amostra mínima', () => {
    expect(matchupPlayer(matchup, 'Syndra', sd)?.name).toBe('Vs Syndra')
    expect(matchupPlayer({ ...matchup, n: 10 }, 'Syndra', sd)).toBeNull()
  })

  it('Arena: as mais usadas, sem taxa de vitória (regra da Riot)', () => {
    const list = arenaPlayers({
      sets: [
        { items: [223006, 223115, 223089, 220007], games: 278, wins: 29 },
        { items: [223006, 223115, 223089, 223135], games: 106, wins: 38 },
        { items: [220004, 220004], games: 10, wins: 9 },
      ],
    })
    expect(list.map((p) => p.kind)).toEqual(['Mais popular', 'Mais popular'])
    expect(list[1].build?.coreItems).toEqual([223006, 223115, 223089, 223135])
    expect(list.every((p) => p.build?.winRate === null && p.winRate === 0)).toBe(true)
  })
})

describe('plano da lane', () => {
  it('divide em cedo, meio e tarde na escala do app', () => {
    const plan = buildLanePlan({ enemyKey: '134', enemyName: 'Syndra', mine: matchup, theirs: null, matchupWr: 47.6, myBuild: null, myTraits: null, enemyTraits: null, sd })
    expect(plan.phases.map((p) => p.id)).toEqual(['early', 'mid', 'late'])
    // Cedo: 237/492 = 48,17% → 47,6 + (48,17 - 49,24) = 46,5
    expect(plan.phases[0].wr).toBe(46.5)
    expect(plan.phases[0].edge).toBe('enemy')
    // Tarde: 179/340 = 52,6% → 51,0
    expect(plan.phases[2].wr).toBe(51)
    expect(plan.spikes.me[0]).toBe('Nível 6 (ult)')
  })

  it('dica muda conforme quem é forte cedo e tarde', () => {
    const ph = (e: 'me' | 'enemy' | 'even' | null, m: typeof e, l: typeof e) =>
      [e, m, l].map((edge, i) => ({ id: (['early', 'mid', 'late'] as const)[i], label: '', wr: 50, games: 100, edge }))
    expect(laneTip(ph('enemy', 'even', 'me'), 'Syndra')).toMatch(/Jogue seguro/)
    expect(laneTip(ph('me', 'even', 'enemy'), 'Syndra')).toMatch(/Pressione cedo/)
    expect(laneTip(ph(null, null, null), 'Syndra')).toMatch(/Poucos jogos/)
    expect(laneTip(ph('enemy', 'enemy', 'even'), 'Syndra')).toMatch(/Syndra é mais forte até o meio do jogo/)
    expect(laneTip(ph('even', 'even', 'me'), 'Syndra')).toMatch(/você ganha força no fim/)
  })
})

describe('próximos objetivos', () => {
  const me = { championName: 'Azir', rawChampionName: '', riotId: 'eu#br1', team: 'ORDER', position: 'MIDDLE', level: 1, items: [], scores: { kills: 0, deaths: 0, assists: 0, creepScore: 0 } }
  const foe = { ...me, riotId: 'foe#br1', team: 'CHAOS' }
  const game = (t: number, events: { EventName: string; EventTime: number; KillerName?: string; DragonType?: string }[]) => ({
    allPlayers: [me, foe],
    events: { Events: events.map((e, i) => ({ EventID: i, ...e })) },
    gameData: { gameTime: t },
  })

  it('início: dragão 5:00, larvas 8:00, arauto 15:00, barão 20:00', () => {
    const up = upcomingObjectives(game(60, []), me)
    expect(up.map((o) => [o.id, o.spawnAt])).toEqual([['dragon', 300], ['grubs', 480], ['herald', 900], ['baron', 1200]])
  })

  it('dragão volta 5 min depois; larvas e arauto somem; barão volta 6 min depois', () => {
    const up = upcomingObjectives(
      game(1500, [
        { EventName: 'DragonKill', EventTime: 1300, KillerName: 'eu', DragonType: 'Fire' },
        { EventName: 'BaronKill', EventTime: 1400, KillerName: 'foe' },
      ]),
      me,
    )
    expect(up.map((o) => [o.id, o.spawnAt])).toEqual([['dragon', 1600], ['baron', 1760]])
  })

  it('alma (4 dragões): próximo é o Ancião, 6 min depois', () => {
    const drakes = [300, 600, 900, 1200].map((t) => ({ EventName: 'DragonKill', EventTime: t, KillerName: 'eu', DragonType: 'Air' }))
    const up = upcomingObjectives(game(1250, drakes), me)
    expect(up.find((o) => o.id === 'elder')).toEqual({ id: 'elder', label: 'Dragão Ancião', spawnAt: 1560 })
    expect(up.some((o) => o.id === 'dragon')).toBe(false)
  })
})

describe('PDL', () => {
  it('escada conta subida e queda de divisão', () => {
    expect(lpDelta({ tier: 'GOLD', division: 'I', lp: 90 }, { tier: 'PLATINUM', division: 'IV', lp: 10 })).toBe(20)
    expect(lpDelta({ tier: 'PLATINUM', division: 'IV', lp: 5 }, { tier: 'GOLD', division: 'I', lp: 80 })).toBe(-25)
    expect(lpDelta({ tier: 'DIAMOND', division: 'I', lp: 95 }, { tier: 'MASTER', division: 'I', lp: 15 })).toBe(20)
    expect(ladderValue({ tier: 'NONE', division: '', lp: 0 })).toBeNull()
    expect(rankLabel({ tier: 'EMERALD', division: 'II', lp: 47 })).toBe('Esmeralda II • 47 PDL')
    expect(ladderLabel(3 * 400 + 2 * 100 + 44)).toBe('Ouro II 44')
  })

  it('agrupa por dia: onde terminou e quanto mudou', () => {
    const day = (d: number, h: number) => new Date(2026, 11, d, h).getTime()
    const rec = (at: number, lp: number, delta: number): MatchRecord => ({
      at, championKey: '268', lane: 'MIDDLE', enemyKey: null, win: delta > 0, kills: 0, deaths: 0, assists: 0, cs: 0, durationSec: 1800, buildLabel: null,
      lp: { queue: 'SOLO', before: { tier: 'GOLD', division: 'II', lp: lp - delta }, after: { tier: 'GOLD', division: 'II', lp }, delta },
    })
    const days = lpByDay([rec(day(20, 10), 40, 20), rec(day(20, 12), 22, -18), rec(day(21, 9), 41, 19)], 'SOLO')
    expect(days.map((d) => [d.label, d.delta, d.games])).toEqual([['20/12', 2, 2], ['21/12', 19, 1]])
    expect(days[1].value).toBe(3 * 400 + 2 * 100 + 41)
  })
})

describe('modo pelo mapa', () => {
  it('11 = SR, 12 = ARAM, 30 = Arena, outros não', () => {
    expect(modeFromMap(11)).toBe('SR')
    expect(modeFromMap(12)).toBe('ARAM')
    expect(modeFromMap(30)).toBe('ARENA')
    expect(modeFromMap(21)).toBeNull()
  })
})

describe('ADC inimigo no overlay', () => {
  it('acha o ADC pela rota e, sem rota, pelo atirador que não é suporte', async () => {
    const { enemyCarry } = await import('../electron/services/threatEngine')
    const champs = [
      { id: 'Jinx', key: '222', name: 'Jinx', tags: ['Marksman'] },
      { id: 'Ashe', key: '22', name: 'Ashe', tags: ['Marksman', 'Support'] },
      { id: 'Azir', key: '268', name: 'Azir', tags: ['Mage'] },
    ] as never
    const p = (name: string, champ: string, team: string, position: string) =>
      ({ riotId: name, summonerName: name, championName: champ, rawChampionName: `game_character_displayname_${champ}`, team, position, level: 1, items: [], scores: { kills: 0, deaths: 0, assists: 0, creepScore: 0 } }) as never
    const me = p('eu', 'Azir', 'ORDER', 'MIDDLE')
    const withLane = { allPlayers: [me, p('a', 'Ashe', 'CHAOS', 'UTILITY'), p('b', 'Jinx', 'CHAOS', 'BOTTOM')] } as never
    expect((enemyCarry(withLane, me, champs) as { championName: string }).championName).toBe('Jinx')
    const noLane = { allPlayers: [me, p('a', 'Ashe', 'CHAOS', 'UTILITY'), p('b', 'Jinx', 'CHAOS', '')] } as never
    expect((enemyCarry(noLane, me, champs) as { championName: string }).championName).toBe('Jinx')
    const none = { allPlayers: [me, p('c', 'Azir', 'CHAOS', 'TOP')] } as never
    expect(enemyCarry(none, me, champs)).toBeNull()
  })
})
