import { describe, expect, it, vi } from 'vitest'
import type { ChampionSummary, OtpBuild, OverlayState, StaticData } from '../shared/types'
import { OverlayService } from '../electron/services/overlayService'
import {
  buildThreats,
  championIdFromRaw,
  findMe,
  powerSpikeLine,
  profileOf,
  recommendSituational,
  type LiveGameData,
  type LivePlayer,
} from '../electron/services/threatEngine'

const C = (id: string, key: string, tags: string[]): ChampionSummary => ({
  id, key, name: id, title: '', tags, image: `${id}.png`, info: { attack: 5, defense: 5, magic: 5, difficulty: 5 },
})
const champs = [C('Azir', '268', ['Mage']), C('Syndra', '134', ['Mage']), C('Viego', '234', ['Assassin', 'Fighter']), C('Ornn', '516', ['Tank']), C('Jinx', '222', ['Marksman'])]

const item = (name: string, gold: number, tags: string[]) => ({ name, gold, image: '', tags })
const sd: StaticData = {
  version: '16.24.1',
  items: {
    '1056': item('Anel de Doran', 400, ['SpellDamage']),
    '3020': item('Sapatos do Feiticeiro', 1100, ['Boots', 'MagicPenetration']),
    '6655': item('Mandíbula de Luden', 2900, ['SpellDamage']),
    '3115': item('Dente de Nashor', 3000, ['SpellDamage', 'AttackSpeed']),
    '3089': item('Rabadon', 3500, ['SpellDamage']),
    '3157': item('Ampulheta de Zhonya', 3250, ['SpellDamage', 'Armor']),
    '3102': item('Véu da Banshee', 3000, ['SpellDamage', 'SpellBlock']),
    '3135': item('Cajado do Vazio', 3000, ['SpellDamage', 'MagicPenetration']),
    '3165': item('Morellonomicon', 2850, ['SpellDamage', 'Health', 'AntiHeal']),
    '6692': item('Eclipse', 2900, ['Damage', 'ArmorPenetration']),
    '3071': item('Cutelo Negro', 3000, ['Damage', 'Health', 'ArmorPenetration']),
    '3068': item('Égide de Fogo Solar', 2700, ['Health', 'Armor']),
    '4401': item('Força da Natureza', 2800, ['Health', 'SpellBlock']),
    '3065': item('Semblante Espiritual', 2700, ['Health', 'SpellBlock']),
    '3031': item('Gume do Infinito', 3450, ['Damage', 'CriticalStrike']),
  },
  spells: {},
  runes: {},
  abilities: {},
}

const P = (champ: string, team: string, position: string, items: number[], k: number, d: number, a: number, level = 9, cs = 80): LivePlayer => ({
  championName: champ,
  rawChampionName: `game_character_displayname_${champ}`,
  riotId: `${champ}#BR1`,
  team,
  position,
  level,
  items: items.map((itemID) => ({ itemID })),
  scores: { kills: k, deaths: d, assists: a, creepScore: cs },
})

const game: LiveGameData = {
  activePlayer: { riotId: 'Azir#BR1', level: 8, currentGold: 1650, abilities: { Q: { abilityLevel: 2 }, W: { abilityLevel: 4 }, E: { abilityLevel: 1 }, R: { abilityLevel: 1 } } },
  allPlayers: [
    P('Azir', 'ORDER', 'MIDDLE', [1056, 3020, 6655], 2, 1, 3, 8),
    P('Jinx', 'ORDER', 'BOTTOM', [3031], 1, 2, 2),
    P('Syndra', 'CHAOS', 'MIDDLE', [1056, 6655], 3, 2, 1, 9),
    P('Viego', 'CHAOS', 'JUNGLE', [6692, 3071, 3020], 7, 1, 3, 11, 120),
    P('Ornn', 'CHAOS', 'TOP', [4401, 3065], 1, 1, 4, 9),
  ],
  gameData: { gameTime: 840, mapNumber: 11 },
}

describe('threatEngine', () => {
  it('converte o nome interno do campeão', () => {
    expect(championIdFromRaw('game_character_displayname_MonkeyKing')).toBe('MonkeyKing')
  })

  it('ranqueia as ameaças e destaca o inimigo mais forte', () => {
    const threats = buildThreats(game, champs, sd)
    expect(threats.map((t) => t.name)).toEqual(['Viego', 'Ornn', 'Syndra'])
    expect(threats[0].goldDiff).toBeGreaterThan(1000)
    expect(threats[0].items).toEqual([6692, 3071, 3020])
    expect(threats[0].profile).toBe('AD Burst')
    expect(threats[1].profile).toBe('Tanque/MR')
    expect(threats[2].profile).toBe('AP Burst')
  })

  it('acha o seu jogador mesmo com formatos de nome diferentes', () => {
    const d: LiveGameData = { ...game, activePlayer: { ...game.activePlayer, riotId: undefined, riotIdGameName: 'azir' } }
    expect(findMe(d, champs, null)?.championName).toBe('Azir')
    const unknown: LiveGameData = { ...game, activePlayer: { ...game.activePlayer, riotId: 'Outro#1' } }
    expect(findMe(unknown, champs, null)).toBeNull()
    // Sem bater o nome, usa o campeão travado na Seleção.
    expect(findMe(unknown, champs, '268')?.championName).toBe('Azir')
  })

  it('perfil por itens: crítico', () => {
    expect(profileOf(C('Jinx', '222', ['Marksman']), [3031], sd)).toBe('DPS/Crítico')
  })

  it('situacionais: prioriza os itens dos Monos e explica o motivo', () => {
    const threats = buildThreats(game, champs, sd)
    const picks = recommendSituational(threats, champs[0], [3102, 3157, 3135, 3089], [6655], sd)
    expect(picks.map((p) => p.itemId)).toEqual([3157, 3135, 3102])
    expect(picks[0].reason).toBe('Prioridade vs Viego 7/1')
    expect(picks[1].reason).toBe('Vs MR Ornn')
    expect(picks[2].reason).toBe('Vs burst Syndra')
  })

  it('situacionais: usa item de referência quando os Monos não têm', () => {
    const threats = buildThreats(game, champs, sd)
    const picks = recommendSituational(threats, champs[0], [3089], [], sd)
    expect(picks[0].itemId).toBe(3157)
  })

  it('linha do power spike', () => {
    expect(powerSpikeLine(1, 8, { name: 'Syndra', level: 9, completed: 1 })).toBe('Seu spike: 2 itens • Syndra: Nvl 9 / 1º item')
    expect(powerSpikeLine(0, 4, null)).toBe('Seu spike: Nvl 6')
  })
})

describe('OverlayService', () => {
  const build: OtpBuild = {
    games: 100,
    winRate: 55,
    runes: null,
    spells: [4, 12],
    startItems: [1056],
    boots: 3020,
    coreItems: [6655, 3115, 3089],
    situational: [3157, 3102, 3135],
    skillPriority: ['W', 'Q', 'E'],
    skillOrder: ['W', 'Q', 'E', 'W', 'W', 'R', 'W', 'Q', 'W', 'Q', 'R', 'Q', 'Q', 'E', 'E', 'R', 'E', 'E'],
  }
  const player = { id: 'p1', kind: 'Mono', playRate: 0.8, proStreamer: null, vsComp: null, name: 'Faker', tag: 'KR1', alias: null, region: 'KR', tier: 'CHALLENGER', lp: 1500, games: 300, winRate: 58, rank: 1, build }

  function setup(live: { allGameData(): Promise<LiveGameData | null> }) {
    const loaded = { championKey: '268', lane: 'MIDDLE', players: [player], loading: false, error: null }
    const builds = {
      lastLocked: null,
      getBuilds: () => loaded,
      load: vi.fn(async () => ({ championKey: '268', lane: 'MIDDLE', players: [player], loading: false, error: null })),
      selectedPlayer: () => player,
      getSelected: () => 0,
      selectPlayer: vi.fn(),
    }
    const stats = {
      counters: vi.fn(async () => ({ avgWr: 51.6, wr: 50, vs: { '134': { vsWr: 49.2, n: 1500 } } })),
    }
    const states: (OverlayState | null)[] = []
    const games: boolean[] = []
    const svc = new OverlayService(
      live,
      stats as never,
      builds as never,
      () => champs,
      async () => sd,
      () => ({ '268:134': 'Respeitar o lvl 6' }),
      (s) => states.push(s),
      (g) => games.push(g),
    )
    return { svc, states, games, builds }
  }

  it('monta o estado do overlay a partir da partida', async () => {
    const { svc, states, games } = setup({ allGameData: async () => game })
    await svc.refresh()
    const s = states.at(-1)!
    expect(games).toEqual([true])
    expect(s.myChampionKey).toBe('268')
    expect(s.enemyKey).toBe('134')
    expect(s.myLane).toBe('MIDDLE')
    expect(s.matchupWr).toBe(47.6)
    expect(s.verdict).toBe('ENEMY')
    expect(s.nextItem).toEqual({ id: 3115, missing: 3000 - 1650 })
    // 8 pontos gastos -> o 9º ponto (nível 9) é W.
    expect(s.nextSkill).toBe('W')
    expect(s.note).toBe('Respeitar o lvl 6')
    expect(s.threats[0].name).toBe('Viego')
    expect(s.situational.map((x) => x.itemId)).toEqual([3157, 3135, 3102])
    expect(s.players[0].label).toBe('Faker • Mono • KR Desafiante')
    expect(s.powerSpike).toContain('Syndra')
  })

  it('avisa quando a partida acaba', async () => {
    let data: LiveGameData | null = game
    const { svc, states, games } = setup({ allGameData: async () => data })
    await svc.refresh()
    data = null
    await svc.refresh()
    expect(games).toEqual([true, false])
    expect(states.at(-1)).toBeNull()
  })

  it('abre o overlay mesmo sem identificar o jogador', async () => {
    const { svc, games, states } = setup({ allGameData: async () => ({ ...game, activePlayer: { ...game.activePlayer, riotId: 'Outro#1' } }) })
    await svc.refresh()
    expect(games).toEqual([true])
    expect(states.at(-1)?.inGame).toBe(true)
  })

  it('ignora ARAM (outro mapa)', async () => {
    const { svc, games } = setup({ allGameData: async () => ({ ...game, gameData: { mapNumber: 12 } }) })
    await svc.refresh()
    expect(games).toEqual([])
  })
})
