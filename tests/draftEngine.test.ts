import { readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { ChampionSummary, DraftSlot, Lane, PoolEntry } from '../shared/types'
import {
  assignLanes,
  classifyMatchup,
  compXray,
  conditionMet,
  laneMatchups,
  parseSession,
  pickSignals,
  scoreCandidate,
  suggestBans,
  type LaneDistribution,
  type StatsView,
} from '../electron/services/draftEngine'
import { MatchupStats, normalizeWr } from '../electron/services/providers/matchupStats'

const fx = (f: string) => JSON.parse(readFileSync(join(__dirname, 'fixtures', f), 'utf8'))

// Campeões mínimos (key = id numérico da Riot).
const C = (id: string, key: string, tags: string[], info = { attack: 5, defense: 5, magic: 5, difficulty: 5 }): ChampionSummary => ({
  id, key, name: id, title: '', tags, image: `${id}.png`, info,
})
const champs: Record<string, ChampionSummary> = Object.fromEntries(
  [
    C('Azir', '268', ['Mage']), C('Syndra', '134', ['Mage']), C('Yasuo', '157', ['Fighter']), C('Orianna', '61', ['Mage']),
    C('Malphite', '54', ['Tank']), C('Darius', '122', ['Fighter']), C('LeeSin', '64', ['Fighter']), C('Jinx', '222', ['Marksman']),
    C('Thresh', '412', ['Support']), C('Renekton', '58', ['Fighter']), C('Viego', '234', ['Assassin']), C('Kaisa', '145', ['Marksman']),
    C('Nautilus', '111', ['Tank']), C('Ornn', '516', ['Tank']), C('Zed', '238', ['Assassin']), C('Draven', '119', ['Marksman']),
    C('Caitlyn', '51', ['Marksman']), C('Talon', '91', ['Assassin']), C('Galio', '3', ['Tank']),
  ].map((c) => [c.key, c]),
)

async function realStats() {
  // Provedor real lendo as respostas gravadas do Lolalytics (sem rede).
  const files: Record<string, string> = {
    'ep=list&lane=top': 'list_top.json', 'ep=list&lane=jungle': 'list_jungle.json', 'ep=list&lane=middle': 'list_middle.json',
    'ep=list&lane=bottom': 'list_bottom.json', 'ep=list&lane=support': 'list_support.json',
    'ep=counter&c=azir&lane=middle&vslane=middle': 'counter_azir_middle_middle.json',
    'ep=build-team&c=azir&lane=middle': 'team_azir_middle.json',
  }
  const fetcher = async (url: string) => {
    const q = new URL(url).searchParams
    const key = ['ep', 'c', 'lane', 'vslane'].filter((k) => q.get(k)).map((k) => `${k}=${q.get(k)}`).join('&')
    return files[key] ? Response.json(fx(files[key])) : Response.json({ status: 404 })
  }
  const dir = join(tmpdir(), `ms-${Math.random()}`)
  return new MatchupStats(dir, fetcher, () => 'emerald_plus', () => 24)
}

describe('parseSession', () => {
  it('lê picks, hovers, bans e rotas do cliente', () => {
    const p = parseSession(
      {
        localPlayerCellId: 2,
        myTeam: [
          { cellId: 0, championId: 516, assignedPosition: 'top' },
          { cellId: 1, championId: 0, championPickIntent: 64, assignedPosition: 'jungle' },
          { cellId: 2, championId: 0, championPickIntent: 268, assignedPosition: 'middle' },
          { cellId: 3, championId: 222, assignedPosition: 'bottom' },
          { cellId: 4, championId: 0, assignedPosition: 'utility' },
        ],
        theirTeam: [5, 6, 7, 8, 9].map((cellId) => ({ cellId, championId: cellId === 7 ? 134 : 0, assignedPosition: '' })),
        actions: [
          [
            { actorCellId: 0, championId: 238, completed: true, isAllyAction: true, type: 'ban' },
            { actorCellId: 5, championId: 7, completed: true, isAllyAction: false, type: 'ban' },
          ],
          [{ actorCellId: 2, championId: 268, completed: false, isAllyAction: true, isInProgress: true, type: 'pick' }],
        ],
        timer: { phase: 'BAN_PICK', adjustedTimeLeftInPhase: 20_000 },
      },
      1000,
    )
    expect(p.allies.map((a) => [a.championKey, a.hover, a.clientLane])).toEqual([
      ['516', false, 'TOP'], ['64', true, 'JUNGLE'], ['268', true, 'MIDDLE'], ['222', false, 'BOTTOM'], [null, false, 'UTILITY'],
    ])
    expect(p.enemies[2].championKey).toBe('134')
    expect(p.allyBans).toEqual(['238'])
    expect(p.enemyBans).toEqual(['7'])
    expect(p.phaseLabel).toBe('Fase de Picks')
    expect(p.timerEndsAt).toBe(21_000)
  })
})

describe('assignLanes (dados reais)', () => {
  it('coloca cada inimigo na rota mais provável', async () => {
    const dist: LaneDistribution = await (await realStats()).laneDistribution()
    const slots = [
      { cellId: 5, championKey: '412' }, // Thresh
      { cellId: 6, championKey: '58' }, // Renekton
      { cellId: 7, championKey: '145' }, // Kai'Sa
      { cellId: 8, championKey: '134' }, // Syndra
      { cellId: 9, championKey: '234' }, // Viego
    ]
    const r = assignLanes(slots, dist, new Map())
    expect(Object.fromEntries(r)).toEqual({ 5: 'UTILITY', 6: 'TOP', 7: 'BOTTOM', 8: 'MIDDLE', 9: 'JUNGLE' })
    // Flex: forçar Syndra no bot leva Kai'Sa para outra rota livre.
    const flex = assignLanes(slots, dist, new Map([[8, 'BOTTOM' as Lane]]))
    expect(flex.get(8)).toBe('BOTTOM')
    expect(flex.get(7)).toBe('MIDDLE')
  })
})

describe('classifyMatchup (faixas da spec)', () => {
  it('usa 52% e 48,4%', () => {
    expect(classifyMatchup(53.2)).toBe('ALLY')
    expect(classifyMatchup(52.0)).toBe('ALLY')
    expect(classifyMatchup(51.9)).toBe('SKILL')
    expect(classifyMatchup(48.5)).toBe('SKILL')
    expect(classifyMatchup(48.4)).toBe('ENEMY')
    expect(classifyMatchup(null)).toBe('UNKNOWN')
  })
})

describe('Raio-X e condições', () => {
  it('detecta time Full AD e falta de AP', () => {
    const x = compXray(['122', '64', '222', '238'], champs) // Darius, Lee, Jinx, Zed
    expect(x.ad).toBe(100)
    expect(x.alerts).toContain('Precisa de AP')
    expect(conditionMet('VS_FULL_AD', [], ['122', '64', '222', '238'], champs)).toBe(true)
    expect(conditionMet('TEAM_NEEDS_AP', ['122', '64', '222'], [], champs)).toBe(true)
    expect(conditionMet('VS_FULL_AD', [], ['134', '61', '222'], champs)).toBe(false)
  })
})

describe('pontuação com dados reais (Azir mid)', () => {
  const slot = (cellId: number, championKey: string | null, lane: Lane | null, extra: Partial<DraftSlot> = {}): DraftSlot => ({
    cellId, championKey, hover: false, lane, laneFromOverride: false, laneFromClient: true, isMe: false, isLaneOpponent: false, name: null, ...extra,
  })

  it('usa WR ajustado da matchup e o peso do tier', async () => {
    const stats = await realStats()
    const [mid, counters, team] = await Promise.all([stats.laneList('MIDDLE'), stats.counters('azir', 'MIDDLE', 'MIDDLE'), stats.team('azir', 'MIDDLE')])
    const view: StatsView = {
      laneList: (l) => (l === 'MIDDLE' ? mid : null),
      counters: (k, l, v) => (k === '268' && l === 'MIDDLE' && v === 'MIDDLE' ? counters : null),
      team: (k, l) => (k === '268' && l === 'MIDDLE' ? team : null),
    }
    const ctx = {
      myCellId: 2,
      myLane: 'MIDDLE' as Lane,
      allies: [slot(0, '516', 'TOP'), slot(2, null, 'MIDDLE', { isMe: true })],
      enemies: [slot(7, '157', 'MIDDLE', { isLaneOpponent: true, laneFromClient: false })],
      unavailable: new Set<string>(),
      champs,
    }
    const t1: PoolEntry = { championKey: '268', tier: 1, lanes: ['MIDDLE'], tags: [], conditions: [], addedAt: 0 }
    const rec = scoreCandidate('268', ctx, view, t1)
    const raw = counters!.vs['157']
    expect(rec.breakdown.laneWr).toBeCloseTo(normalizeWr(raw.vsWr, counters!.avgWr), 1)
    expect(rec.breakdown.laneWr!).toBeGreaterThan(53) // Azir vai bem contra Yasuo
    expect(rec.breakdown.lane!).toBeGreaterThan(60)
    expect(rec.breakdown.tierBonus).toBe(8)
    expect(rec.reasons.join(' ')).toContain('Bom vs Yasuo')
    const asT2 = scoreCandidate('268', ctx, view, { ...t1, tier: 2 })
    expect(rec.score - asT2.score).toBe(5)

    const m = laneMatchups([slot(2, '268', 'MIDDLE', { isMe: true })], ctx.enemies, view)
    expect(m.find((x) => x.lane === 'MIDDLE')?.verdict).toBe('ALLY')

    const bans = suggestBans([t1], 'MIDDLE', view, new Set(), champs)
    expect(bans).toHaveLength(3)
    expect(bans[0].reason).toMatch(/^Countera Azir \(\d+\.\d%\)$/)
  })

  it('Tier 3 ganha bônus só com a condição cumprida', () => {
    const view: StatsView = { laneList: () => null, counters: () => null, team: () => null }
    const t3: PoolEntry = { championKey: '54', tier: 3, lanes: ['TOP'], tags: [], conditions: ['VS_FULL_AD'], addedAt: 0 }
    const base = { myCellId: 0, myLane: 'TOP' as Lane, allies: [slot(0, null, 'TOP', { isMe: true })], unavailable: new Set<string>(), champs }
    const fullAd = scoreCandidate('54', { ...base, enemies: ['122', '64', '222', '238'].map((k, i) => slot(5 + i, k, null)) }, view, t3)
    const mixed = scoreCandidate('54', { ...base, enemies: ['134', '61', '222'].map((k, i) => slot(5 + i, k, null)) }, view, t3)
    expect(fullAd.conditionMet).toBe(true)
    expect(mixed.conditionMet).toBe(false)
    expect(fullAd.score - mixed.score).toBe(20)
  })
})

describe('comparação da pool na rota de baixo', () => {
  const slot = (cellId: number, championKey: string | null, lane: Lane | null, extra: Partial<DraftSlot> = {}): DraftSlot => ({
    cellId, championKey, hover: false, lane, laneFromOverride: false, laneFromClient: true, isMe: false, isLaneOpponent: false, name: null, ...extra,
  })
  // Média do elo em 51%: tudo aparece 1 ponto abaixo do valor cru.
  const wr = (vsWr: number, n = 5000) => ({ vsWr, n })
  const vs: Record<string, Record<string, Record<string, ReturnType<typeof wr>>>> = {
    '222': { BOTTOM: { '119': wr(53) }, UTILITY: { '111': wr(50) } },
    '51': { BOTTOM: { '119': wr(53) }, UTILITY: { '111': wr(50) } },
  }
  const duo: Record<string, Record<string, ReturnType<typeof wr>>> = {
    '222': { UTILITY: wr(55), TOP: wr(51) },
    '51': { UTILITY: wr(47), TOP: wr(51) },
  }
  const view = {
    laneList: (l: Lane) => (l === 'BOTTOM' ? { avgWr: 51, champions: {} } : null),
    counters: (k: string, _l: Lane, v: Lane) => (vs[k]?.[v] ? { avgWr: 51, vs: vs[k][v] } : null),
    team: (k: string) => ({ byLane: { UTILITY: { '412': duo[k].UTILITY }, TOP: { '54': duo[k].TOP } } }),
  } as unknown as StatsView
  const ctx = (over: Partial<{ allies: DraftSlot[]; enemies: DraftSlot[] }> = {}) => ({
    myCellId: 3,
    myLane: 'BOTTOM' as Lane,
    allies: [slot(0, '54', 'TOP'), slot(3, null, 'BOTTOM', { isMe: true }), slot(4, '412', 'UTILITY')],
    enemies: [slot(8, '119', 'BOTTOM', { isLaneOpponent: true }), slot(9, '111', 'UTILITY')],
    unavailable: new Set<string>(),
    champs,
    ...over,
  })

  it('separa ADC deles, suporte deles, seu suporte e os dois times', () => {
    const s = Object.fromEntries(pickSignals('222', ctx(), view).map((x) => [x.id, x]))
    expect(s.lane).toMatchObject({ keys: ['119'], wr: 52 })
    expect(s.enemyPartner).toMatchObject({ keys: ['111'], wr: 49 })
    expect(s.myPartner).toMatchObject({ keys: ['412'], wr: 54 })
    expect(s.allies).toMatchObject({ keys: ['54', '412'], wr: 52 })
    expect(s.enemies).toMatchObject({ keys: ['119', '111'], wr: 50.5 })
  })

  it('fica sem número enquanto o suporte deles não escolhe', () => {
    const c = ctx({ enemies: [slot(8, '119', 'BOTTOM', { isLaneOpponent: true }), slot(9, null, null)] })
    expect(pickSignals('222', c, view).find((x) => x.id === 'enemyPartner')).toEqual({ id: 'enemyPartner', keys: [], wr: null, games: 0 })
  })

  it('a dupla com o seu suporte pesa na nota', () => {
    // Iguais em tudo, menos com Thresh.
    expect(scoreCandidate('222', ctx(), view, null).score).toBeGreaterThan(scoreCandidate('51', ctx(), view, null).score + 5)
  })

  it('fora da rota de baixo não compara suportes', () => {
    expect(pickSignals('222', { ...ctx(), myLane: 'MIDDLE' }, view).map((x) => x.id)).toEqual(['lane', 'allies', 'enemies'])
  })
})
