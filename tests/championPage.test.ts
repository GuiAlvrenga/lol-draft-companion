import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { apheliosWeapon } from '../shared/championGuides'
import { formatMinute, minuteFor, stackDef, stackNow, stackTargets, targetAt } from '../shared/stackTargets'
import type { MatchRecord, StaticData } from '../shared/types'
import { apheliosNow, bonusStats, champGuide, closers, kaisaEvolution, statAtLevel } from '../electron/services/champGuide'
import { buildChampionPage, championMatches, coreShopping, mainLane } from '../electron/services/championPage'
import { normalize } from '../electron/services/localStore'
import { toMatchRecord, type LcuGameDetail } from '../electron/services/matchImport'
import { parseOverview, type CounterTable, type TeamTable } from '../electron/services/providers/matchupStats'

const item = (gold: number, stats: { ad?: number; ap?: number; as?: number } = {}, tags: string[] = [], from: number[] = []) => ({ name: `i${gold}`, gold, image: '', tags, from, stats, sr: true })
const sd: StaticData = {
  version: 'x',
  items: {
    '1036': item(350, { ad: 10 }),
    '1037': item(875, { ad: 25 }),
    '1038': item(1300, { ad: 40 }),
    '1042': item(300, { as: 10 }),
    '1043': item(700, { as: 15 }),
    '1052': item(400, { ap: 20 }),
    '1058': item(1200, { ap: 60 }),
    '3115': item(3000, { ap: 80, as: 50 }, [], [1043, 1052]),
    '6672': item(3100, { ad: 45, as: 40 }, [], [1037, 1043]),
    '3124': item(3000, { ad: 30, ap: 90, as: 30 }, [], [1043, 1058]),
    '3006': item(1100, { as: 25 }, ['Boots']),
    '3031': item(3500, { ad: 75 }, [], [1038, 1037]),
    '2003': item(50, {}, ['Consumable']),
    '9999': { ...item(100, { ad: 100 }), sr: false },
  },
  spells: {},
  runes: {},
  abilities: {},
  champStats: {
    '145': { range: 525, ad: 59, adPerLevel: 0, as: 0.644, asPerLevel: 1.8 },
    '51': { range: 650, ad: 62, adPerLevel: 0, as: 0.681, asPerLevel: 4 },
    '119': { range: 550, ad: 60, adPerLevel: 0, as: 0.679, asPerLevel: 2.7 },
  },
}

let t0 = Date.UTC(2026, 11, 1)
const rec = (p: Partial<MatchRecord>): MatchRecord => ({
  at: (t0 += 3600_000),
  championKey: '145',
  lane: 'BOTTOM',
  enemyKey: '51',
  win: true,
  kills: 8,
  deaths: 4,
  assists: 6,
  cs: 210,
  durationSec: 30 * 60,
  buildLabel: null,
  ...p,
})

const counters: CounterTable = {
  avgWr: 51.6,
  wr: 51,
  vs: {
    '51': { vsWr: 53.0, n: 25000 }, // Caitlyn: 51.4 normalizado
    '119': { vsWr: 49.5, n: 9000 }, // Draven: 47.9
    '221': { vsWr: 47.0, n: 15000 }, // Zeri: 45.4
    '96': { vsWr: 46.0, n: 6000 }, // Kog'Maw: 44.4
    '81': { vsWr: 54.4, n: 55000 }, // Ezreal: 52.8
    '999': { vsWr: 30, n: 10 }, // poucos jogos: some
  },
}
const team: TeamTable = { byLane: { UTILITY: { '412': { vsWr: 53.0, n: 40000 }, '53': { vsWr: 52.6, n: 69000 }, '117': { vsWr: 49.0, n: 30000 } } } }
const overview = parseOverview(JSON.parse(readFileSync(join(__dirname, 'fixtures', 'overview_kaisa_bottom.json'), 'utf8')))

describe('parseOverview (Lolalytics build-full sem oponente)', () => {
  it('lê médias do elo, duração, itens por posição e core', () => {
    expect(overview.avgWr).toBeGreaterThan(45)
    expect(overview.stats.deaths).toBeGreaterThan(0)
    expect(overview.stats.minions).toBeGreaterThan(100)
    expect(Object.keys(overview.time).length).toBeGreaterThanOrEqual(6)
    expect(overview.slots.filter((s) => s.slot === 1).length).toBeGreaterThan(0)
    expect(overview.core?.set.length).toBeGreaterThanOrEqual(2)
    expect(overview.winCore?.set.length).toBeGreaterThanOrEqual(2)
  })
})

describe('página do campeão', () => {
  const names = { '145': "Kai'Sa", '51': 'Caitlyn', '119': 'Draven', '221': 'Zeri', '96': "Kog'Maw", '81': 'Ezreal', '412': 'Thresh', '53': 'Blitzcrank', '117': 'Lulu' }
  const matches: MatchRecord[] = [
    // 4 derrotas curtas contra a Zeri, morrendo cedo
    ...Array.from({ length: 4 }, () => rec({ enemyKey: '221', win: false, deaths: 8, durationSec: 22 * 60, deaths10: 3, cs10: 60, goldDiff10: -500, items: [6672, 3124, 3006], allyKey: '412' })),
    // 5 vitórias longas
    ...Array.from({ length: 5 }, () => rec({ enemyKey: '81', win: true, deaths: 2, kills: 12, durationSec: 38 * 60, cs: 340, deaths10: 0, cs10: 80, goldDiff10: 400, items: [6672, 3124, 3006, 3031], allyKey: '53' })),
    rec({ championKey: '99', lane: 'MIDDLE', deaths10: 0.5 }),
    rec({ championKey: '145', mode: 'ARAM' }),
  ]
  const page = buildChampionPage({
    championKey: '145',
    championId: 'Kaisa',
    lane: 'BOTTOM',
    poolLanes: ['BOTTOM'],
    matches,
    overview,
    counters,
    team,
    sd,
    csTarget: 7,
    stackOverrides: {},
    names,
  })

  it('conta só Summoner\u2019s Rift do campeão na rota', () => {
    expect(championMatches(matches, '145', 'BOTTOM')).toHaveLength(9)
    expect(page.mine.games).toBe(9)
    expect(page.mine.wins).toBe(5)
    expect(page.fewGames).toBe(false)
    expect(mainLane(matches, '145')).toBe('BOTTOM')
  })

  it('compara com o elo e acha erros e pontos fortes', () => {
    expect(page.elo?.kda).toBeGreaterThan(1)
    expect(page.elo?.csPerMin).toBeGreaterThan(5)
    expect(page.weaknesses.some((w) => /antes dos 10 min/.test(w.text))).toBe(true)
    expect(page.weaknesses.some((w) => /Contra Zeri você tem 0V 4D/.test(w.text))).toBe(true)
    expect(page.weaknesses.some((w) => /até 25 min/.test(w.text))).toBe(true)
    expect(page.strengths.some((w) => /35\+ min/.test(w.text)), JSON.stringify(page.strengths)).toBe(true)
    expect(page.durationTip).toMatch(/escala bem/)
    // Frases sem artigo de gênero antes do nome do campeão.
    for (const t of [...page.weaknesses, ...page.strengths]) expect(t.text).not.toMatch(/\b(da|do) Kai/)
  })

  it('não diz que você escala bem quando o fim do jogo também é ruim', () => {
    const at = (min: number, win: boolean, i: number): MatchRecord => ({ ...matches[0], championKey: '145', lane: 'BOTTOM', at: min * 1000 + i, durationSec: min * 60, win })
    const list = [at(20, false, 1), at(20, false, 2), at(20, false, 3), at(38, true, 1), at(38, false, 2), at(38, false, 3), at(38, false, 4)]
    const make = (m: MatchRecord[]) => buildChampionPage({ championKey: '145', championId: 'Kaisa', poolLanes: [], lane: 'BOTTOM', matches: m, overview, counters, team, sd, csTarget: 7, stackOverrides: {}, names })
    expect(make(list).durationTip).toBeNull()
    expect(make([...list, at(38, true, 5), at(38, true, 6)]).durationTip).toMatch(/escala bem/)
  })

  it('counters, forte contra, sinergia (com o seu histórico com o suporte) e bans', () => {
    expect(page.counters.map((r) => r.championKey)).toEqual(['96', '221', '119'])
    expect(page.strongAgainst.map((r) => r.championKey)).toEqual(['81', '51'])
    expect(page.counters.find((r) => r.championKey === '221')).toMatchObject({ myGames: 4, myWins: 0 })
    expect(page.synergy?.lane).toBe('UTILITY')
    expect(page.synergy?.rows[0]).toMatchObject({ championKey: '412', myGames: 4, myWins: 0 })
    expect(page.bans[0].championKey).toBe('221')
    expect(page.bans.some((b) => b.championKey === '999')).toBe(false)
  })

  it('suas builds pelos itens no fim e as do elo', () => {
    const mine = page.builds.filter((b) => b.source === 'mine')
    expect(mine[0]).toMatchObject({ games: 5, wins: 5 })
    expect(mine[1]).toMatchObject({ games: 4, wins: 0 })
    expect(page.builds.some((b) => b.source === 'elo')).toBe(true)
  })

  it('ADCs inimigos: alcance e dica', () => {
    const cait = page.enemyAdcs.find((e) => e.championKey === '51')!
    expect(page.myRange).toBe(525)
    expect(cait.rangeDiff).toBe(125)
    expect(cait.tip).toMatch(/125 a mais de alcance/)
  })

  it('evolução com média móvel e por duração', () => {
    expect(page.evolution).toHaveLength(9)
    expect(page.evolution[3].wrRolling).toBe(0)
    expect(page.evolution[8].wrRolling).toBeCloseTo(55.6, 1)
    expect(page.durations.map((d) => d.games)).toEqual([4, 0, 5])
  })

  it('poucos jogos: não tira conclusão', () => {
    const few = buildChampionPage({ championKey: '145', championId: 'Kaisa', lane: 'BOTTOM', poolLanes: [], matches: matches.slice(0, 2), overview: null, counters: null, team: null, sd, csTarget: 7, names })
    expect(few.fewGames).toBe(true)
    expect(few.weaknesses).toEqual([])
    expect(few.elo).toBeNull()
  })

  it('compras: peças do core da mais cara para a mais barata', () => {
    const list = coreShopping([6672, 3124], sd)
    expect(list.map((s) => s.itemId)).toEqual([1058, 1037, 1043])
    expect(list[0].forItem).toBe(3124)
  })
})

describe('metas de acúmulo', () => {
  const smolder = stackDef('Smolder')!
  const t = stackTargets(smolder)
  it('interpola e extrapola', () => {
    expect(targetAt(t, 0)).toBe(0)
    expect(targetAt(t, 10)).toBe(95)
    expect(targetAt(t, 12.5)).toBeCloseTo(127.5)
    expect(targetAt(t, 40)).toBeCloseTo(465)
    expect(minuteFor(t, 225)).toBeCloseTo(19.33, 1)
    expect(minuteFor(t, 95)).toBeCloseTo(10)
  })
  it('meta agora e próximo marco', () => {
    const now = stackNow('Smolder', 14 * 60)!
    expect(now.target).toBe(147)
    expect(now.next?.value).toBe(225)
    expect(formatMinute(now.next!.etaMin)).toBe('19:20')
    expect(stackNow('Jinx', 600)).toBeNull()
  })
  it('usa o que você ajustou', () => {
    expect(stackTargets(smolder, { Smolder: [10, 20, 30, 40] })).toEqual([10, 20, 30, 40])
    expect(stackNow('Smolder', 600, { Smolder: [10, 20, 30, 40] })!.target).toBe(10)
  })
  it('normaliza as metas salvas', () => {
    const s = normalize({ settings: { stackTargets: { Smolder: [1, 2, 3, 4], 'x y': [1, 2, 3, 4], Senna: [1, 2] } } } as never).settings
    expect(s.stackTargets).toEqual({ Smolder: [1, 2, 3, 4] })
  })
})

describe('Kai\u2019Sa e Aphelios no overlay', () => {
  const base = sd.champStats!['145']
  it('atributos adicionais a partir do que o jogo informa', () => {
    expect(statAtLevel(59, 2, 1)).toBe(59)
    expect(statAtLevel(59, 2, 18)).toBeCloseTo(59 + 2 * 17 * (0.7025 + 0.0175 * 17))
    const b = bonusStats({ attackDamage: 123, abilityPower: 20, attackSpeed: 0.644 * 1.58 }, 9, base)
    expect(b).toEqual({ ad: 64, ap: 20, as: 58 })
  })
  it('itens que fecham a evolução', () => {
    const c = closers('ad', 36, sd)
    expect(c.map((x) => [x.id, x.closes])).toEqual([
      [1036, false],
      [1037, false],
      [1038, true],
    ])
    expect(closers('ad', 36, sd).some((x) => x.id === 9999)).toBe(false)
  })
  it('evolução e ordem pela build', () => {
    const k = kaisaEvolution({ stats: { attackDamage: 123, abilityPower: 20, attackSpeed: 0.644 * 1.58 }, level: 9, base, req: { Q: 100, W: null, E: 100 }, sd, coreItems: [6672] })
    expect(k.style).toBe('AD')
    expect(k.order).toEqual(['Q', 'E', 'W'])
    expect(k.lines.find((l) => l.skill === 'Q')).toMatchObject({ have: 64, need: 100, done: false })
    expect(k.lines.find((l) => l.skill === 'W')?.need).toBe(100)
    const ap = kaisaEvolution({ stats: { attackDamage: 59, abilityPower: 110, attackSpeed: 0.644 }, level: 9, base, sd, coreItems: [3115] })
    expect(ap.style).toBe('AP')
    expect(ap.lines.find((l) => l.skill === 'W')?.done).toBe(true)
  })
  it('arma do Aphelios pelo Q (quando o jogo informa)', () => {
    expect(apheliosWeapon({ id: 'ApheliosInfernumQ', displayName: 'Onda Crepuscular' })).toBe('Infernum')
    expect(apheliosWeapon({ displayName: 'Q' })).toBeNull()
    expect(apheliosNow(undefined).tip).toMatch(/Calibrum na mão/)
  })
  it('champGuide junta tudo só para quem tem conteúdo', () => {
    expect(champGuide({ championId: 'Jinx', championKey: '222', gameTime: 600, level: 9, sd, coreItems: [] })).toBeNull()
    const g = champGuide({ championId: 'Kaisa', championKey: '145', gameTime: 600, level: 9, stats: { attackDamage: 100 }, sd, coreItems: [] })
    expect(g?.kaisa?.lines).toHaveLength(3)
    expect(champGuide({ championId: 'Senna', championKey: '235', gameTime: 1200, level: 12, sd, coreItems: [] })?.stack?.target).toBe(105)
  })
})

describe('partidas lidas do cliente: itens e dupla', () => {
  it('guarda itens, ouro e o suporte', () => {
    const g: LcuGameDetail = {
      gameId: 1,
      queueId: 420,
      gameCreation: 0,
      gameDuration: 1800,
      participants: [
        { championId: 145, teamId: 100, stats: { win: true, kills: 1, deaths: 1, assists: 1, item0: 6672, item1: 0, item2: 3006, item6: 3340, goldEarned: 12000 } },
        { championId: 412, teamId: 100 },
        { championId: 51, teamId: 200 },
        { championId: 53, teamId: 200 },
      ],
    }
    const dist = { '145': { BOTTOM: 0.95 }, '412': { UTILITY: 0.95 }, '51': { BOTTOM: 0.95 }, '53': { UTILITY: 0.95 } }
    const r = toMatchRecord(g, { championId: 145, teamId: 100 }, dist)!
    expect(r.lane).toBe('BOTTOM')
    expect(r.enemyKey).toBe('51')
    expect(r.allyKey).toBe('412')
    expect(r.items).toEqual([6672, 3006])
    expect(r.gold).toBe(12000)
  })
})

describe('store: acúmulos, notas do campeão e releitura das partidas', () => {
  it('lê de novo as partidas antigas sem perder os acúmulos digitados', async () => {
    const { mkdtempSync } = await import('node:fs')
    const { tmpdir } = await import('node:os')
    const { LocalStore } = await import('../electron/services/localStore')
    const store = new LocalStore(mkdtempSync(join(tmpdir(), 'dc-')))
    const old = rec({ gameId: 7, at: 1000 })
    store.addImported([old])
    store.setMatchStacks(1000, 140)
    expect(store.get().imported[0].stacks).toBe(140)
    store.addImported([{ ...old, items: [6672], allyKey: '412' }])
    expect(store.get().imported).toHaveLength(1)
    expect(store.get().imported[0]).toMatchObject({ items: [6672], allyKey: '412', stacks: 140 })
    store.setMatchStacks(1000, null)
    expect(store.get().imported[0].stacks).toBeNull()
    store.setChampionNote('145', 'feche o Q antes do 2º item')
    expect(store.get().championNotes['145']).toMatch(/feche o Q/)
    store.setChampionNote('145', '  ')
    expect(store.get().championNotes['145']).toBeUndefined()
  })
})
