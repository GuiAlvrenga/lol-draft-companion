import { describe, expect, it, vi } from 'vitest'
import type { ChampionSummary, DraftSlot, DraftState, OtpBuild, OverlayState, StaticData } from '../shared/types'
import { loadingGameData, OverlayService } from '../electron/services/overlayService'
import {
  buildThreats,
  buyAlert,
  championIdFromRaw,
  enemyResists,
  newEnemyItems,
  objectives,
  teamGold,
  findMe,
  powerSpikeLine,
  profileOf,
  answerThreats,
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

  it('radar: cada inimigo leva o item que responde a ele', () => {
    const threats = buildThreats(game, champs, sd)
    const out = answerThreats(threats, champs[0], { coreItems: [3135], situational: [3102] }, [3157], sd)
    expect(out.map((t) => [t.name, t.answer])).toEqual([
      ['Viego', { itemId: 3157, have: 'owned' }],
      ['Ornn', { itemId: 3135, have: 'build' }],
      ['Syndra', { itemId: 3102, have: null }],
    ])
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

  function setup(live: { allGameData(): Promise<LiveGameData | null> }, data = sd) {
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
      async () => data,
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

  it('no começo da partida, pede os itens iniciais e não uma peça do primeiro item', async () => {
    const sdStart: StaticData = { ...sd, items: { ...sd.items, '1056': { ...sd.items['3089'], gold: 400, from: [] }, '1052': { ...sd.items['3089'], gold: 400, from: [] }, '6655': { ...sd.items['6655'], from: [1052] } } }
    const at = (gameTime: number, items: number[], gold: number): LiveGameData => ({
      ...game,
      gameData: { ...game.gameData!, gameTime },
      activePlayer: { ...game.activePlayer!, currentGold: gold },
      allPlayers: game.allPlayers!.map((p) => (p.championName === 'Azir' ? { ...p, items: items.map((itemID) => ({ ...game.allPlayers![0].items[0], itemID, count: 1 })) } : p)),
    })
    let data = at(15, [], 500)
    const { svc, states } = setup({ allGameData: async () => data }, sdStart)
    await svc.refresh()
    expect(states.at(-1)!.shopping).toMatchObject({ kind: 'start', parts: [{ id: 1056, status: 'first' }] })
    expect(states.at(-1)!.buyAlert).toBeNull()
    // Comprou o inicial: volta a olhar para o primeiro item da build.
    data = at(30, [1056], 400)
    await svc.refresh()
    expect(states.at(-1)!.shopping?.kind).toBe('item')
    expect(states.at(-1)!.buyAlert).toEqual({ itemId: 1052, full: false })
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

  const slot = (cellId: number, championKey: string, lane: DraftSlot['lane'], isMe = false): DraftSlot => ({
    cellId, championKey, hover: false, lane, laneFromOverride: false, laneFromClient: false, isMe, isLaneOpponent: false, name: null,
  })
  const draft = {
    active: true, demo: false, myLane: 'MIDDLE', myChampionKey: '268',
    allies: [slot(0, '268', 'MIDDLE', true), slot(1, '222', 'BOTTOM')],
    enemies: [slot(5, '134', 'MIDDLE'), slot(6, '234', 'JUNGLE'), slot(7, '516', 'TOP')],
  } as unknown as DraftState

  it('monta a partida da tela de carregamento com a Seleção', () => {
    const d = loadingGameData(draft, champs)!
    expect(d.allPlayers!.map((p) => `${p.team}:${p.championName}:${p.position}`)).toEqual([
      'ORDER:Azir:MIDDLE', 'ORDER:Jinx:BOTTOM', 'CHAOS:Syndra:MIDDLE', 'CHAOS:Viego:JUNGLE', 'CHAOS:Ornn:TOP',
    ])
    expect(loadingGameData(null, champs)).toBeNull()
    expect(loadingGameData({ ...draft, myChampionKey: null }, champs)).toBeNull()
  })

  it('mostra o overlay na tela de carregamento e troca para o ao vivo quando a partida abre', async () => {
    let data: LiveGameData | null = null
    const { svc, states, games } = setup({ allGameData: async () => data })
    const ended = vi.fn()
    ;(svc as unknown as { opts: { onMatchEnd: unknown } }).opts.onMatchEnd = ended
    svc.setLoading(loadingGameData(draft, champs))
    await new Promise((r) => setTimeout(r, 0))
    await svc.refresh()
    const s = states.at(-1)!
    expect(games).toEqual([true])
    expect(s.loading).toBe(true)
    expect(s.myChampionKey).toBe('268')
    expect(s.enemyKey).toBe('134')
    expect(s.note).toBe('Respeitar o lvl 6')
    expect(s.nextSkill).toBe('W')
    expect(s.alerts).toEqual([])

    data = game
    await svc.refresh()
    expect(states.at(-1)!.loading).toBe(false)

    // A API ao vivo fechou antes do cliente sair da partida: não volta para a Seleção.
    data = null
    await svc.refresh()
    expect(states.at(-1)).toBeNull()
    expect(games).toEqual([true, false])

    // Só a partida de verdade entra no histórico.
    expect(ended).toHaveBeenCalledTimes(1)
    expect(ended.mock.calls[0][0].durationSec).toBe(840)
    svc.setLoading(null)
  })

  it('tela de carregamento sozinha não entra no histórico', async () => {
    const { svc, games } = setup({ allGameData: async () => null })
    const ended = vi.fn()
    ;(svc as unknown as { opts: { onMatchEnd: unknown } }).opts.onMatchEnd = ended
    svc.setLoading(loadingGameData(draft, champs))
    await svc.refresh()
    svc.setLoading(null)
    await svc.refresh()
    expect(games).toEqual([true, false])
    expect(ended).not.toHaveBeenCalled()
  })

  it('ignora modos sem suporte (ex.: Mata-Mata / Nexus Blitz)', async () => {
    const { svc, games } = setup({ allGameData: async () => ({ ...game, gameData: { mapNumber: 21 } }) })
    await svc.refresh()
    expect(games).toEqual([])
  })

  it('ARAM: sem rota, sem objetivos e sem plano da lane', async () => {
    const { svc, games, states } = setup({ allGameData: async () => ({ ...game, gameData: { mapNumber: 12, gameTime: 300 } }) })
    await svc.refresh()
    expect(games).toEqual([true])
    const s = states.at(-1)!
    expect(s.mode).toBe('ARAM')
    expect(s.myLane).toBeNull()
    expect(s.enemyKey).toBeNull()
    expect(s.objectives).toBeNull()
    expect(s.upcoming).toBeNull()
  })
})

describe('extras do overlay', () => {
  const me = game.allPlayers![0]
  it('soma o ouro em itens por time e por rota', () => {
    const g = teamGold(game, me, sd)
    expect(g.ally).toBe(400 + 1100 + 2900 + 3450)
    expect(g.enemy).toBe(400 + 2900 + 2900 + 3000 + 1100 + 2800 + 2700)
    expect(g.lanes.find((l) => l.lane === 'MIDDLE')).toEqual({ lane: 'MIDDLE', ally: 4400, enemy: 3300 })
  })

  it('mostra quem fez resistência mágica', () => {
    const r = enemyResists(game, me, champs, sd)
    expect(r.mr).toEqual([{ name: 'Ornn', count: 2 }])
    expect(r.armor).toEqual([])
  })

  it('conta objetivos pelos eventos', () => {
    const g: LiveGameData = { ...game, events: { Events: [
      { EventID: 0, EventTime: 0, EventName: 'DragonKill', DragonType: 'Fire', KillerName: 'Azir' },
      { EventID: 0, EventTime: 0, EventName: 'DragonKill', DragonType: 'Water', KillerName: 'Viego' },
      { EventID: 0, EventTime: 0, EventName: 'TurretKilled', TurretKilled: 'Turret_T2_C_05_A', KillerName: 'Azir' },
      { EventID: 0, EventTime: 0, EventName: 'TurretKilled', TurretKilled: 'Turret_T1_L_03_A', KillerName: 'Minion' },
      { EventID: 0, EventTime: 0, EventName: 'HordeKill', KillerName: 'Viego' },
    ] } }
    const o = objectives(g, me)
    expect(o.ally.dragons).toEqual(['Fire'])
    expect(o.ally.towers).toBe(1)
    expect(o.enemy).toMatchObject({ dragons: ['Water'], towers: 1, grubs: 1 })
  })

  it('avisa quando o ouro fecha o item ou um componente', () => {
    const s2: StaticData = { ...sd, items: { ...sd.items, '3089': { ...sd.items['3089'], from: [1058, 1058] }, '1058': item('Bastão Desnecessariamente Grande', 1200, ['SpellDamage']) } }
    expect(buyAlert(3089, 3600, [], s2)).toEqual({ itemId: 3089, full: true })
    expect(buyAlert(3089, 2300, [1058], s2)).toEqual({ itemId: 3089, full: true })
    expect(buyAlert(3089, 1300, [], s2)).toEqual({ itemId: 1058, full: false })
    expect(buyAlert(3089, 500, [], s2)).toBeNull()
  })

  it('detecta item novo do inimigo só depois da primeira leitura', () => {
    const prev = new Map<string, Set<number>>()
    expect(newEnemyItems(prev, game, me, champs, sd)).toEqual([])
    const g = { ...game, allPlayers: game.allPlayers!.map((p) => (p.championName === 'Syndra' ? { ...p, items: [...p.items, { itemID: 3157 }] } : p)) }
    expect(newEnemyItems(prev, g, me, champs, sd)).toEqual(['Syndra fechou Ampulheta de Zhonya'])
  })
})
