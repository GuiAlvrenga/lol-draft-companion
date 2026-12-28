import { describe, expect, it } from 'vitest'
import { adcKeys, championIndex } from '../electron/services/championIndex'
import { buildChampionPage, extremes } from '../electron/services/championPage'
import type { LaneList } from '../electron/services/providers/matchupStats'
import type { PageMatchupRow } from '../shared/types'

const list = (champions: Record<string, [wr: number, pct: number, games: number]>): LaneList => ({
  avgWr: 52,
  champions: Object.fromEntries(Object.entries(champions).map(([k, [wr, pctLane, games]]) => [k, { wr, pr: 1, pctLane, games }])),
})
// 222 Jinx, 235 Senna, 157 Yasuo, 99 Lux
const bottom = list({ '222': [53, 99, 9000], '235': [51, 6, 700], '157': [53, 17, 800], '99': [52, 7, 300] })
const lists = { BOTTOM: bottom, UTILITY: list({ '235': [50, 93, 9000], '99': [52, 60, 5000] }), MIDDLE: list({ '157': [51, 60, 4000], '99': [53, 32, 2500] }), TOP: list({ '157': [50, 22, 1000] }), JUNGLE: null }

const row = (key: string, wr: number, n = 1000): PageMatchupRow => ({ championKey: key, wr, n, myGames: 0, myWins: 0 })

describe('lista de campeões', () => {
  it('rotas da mais jogada para a menos, com o WR ajustado à média', () => {
    const i = championIndex(lists)
    expect(i['222'].lanes).toEqual([{ lane: 'BOTTOM', wr: 51, games: 9000, pct: 99 }])
    expect(i['99'].lanes.map((l) => l.lane)).toEqual(['UTILITY', 'MIDDLE'])
  })
  it('filtro de ADC: só atiradores, com a Senna e sem o Yasuo', () => {
    const i = championIndex(lists)
    expect(i['235'].filters).toEqual(['UTILITY', 'BOTTOM'])
    expect(i['157'].lanes.map((l) => l.lane)).toEqual(['MIDDLE', 'TOP', 'BOTTOM'])
    expect(i['157'].filters).toEqual(['MIDDLE', 'TOP'])
  })
  it('sem a lista do elo, ADC é a classe da Riot', () => {
    expect([...adcKeys(null, [{ key: '222', tags: ['Marksman'] }, { key: '99', tags: ['Mage'] }])]).toEqual(['222'])
  })
})

describe('matchups boas e ruins', () => {
  it('mostra 5 de cada mesmo quando quase todas passam de 50%', () => {
    const rows = Array.from({ length: 14 }, (_, i) => row(String(i), 49.5 + i))
    const { worst, best } = extremes(rows, rows)
    expect(worst.map((r) => r.championKey)).toEqual(['0', '1', '2', '3', '4'])
    expect(best.map((r) => r.championKey)).toEqual(['13', '12', '11', '10', '9'])
  })
  it('campeão pouco jogado: completa com os oponentes mais comuns, sem repetir', () => {
    const everyone = Array.from({ length: 12 }, (_, i) => row(String(i), 45 + i, 200 - i * 10))
    const { worst, best } = extremes(everyone.slice(0, 3), everyone)
    expect(worst).toHaveLength(5)
    expect(best).toHaveLength(5)
    expect(new Set([...worst, ...best].map((r) => r.championKey)).size).toBe(10)
    expect(best.some((r) => r.championKey === '11')).toBe(false)
  })
  it('poucas matchups ou nenhuma', () => {
    expect(extremes([row('1', 51)], [row('1', 51)])).toMatchObject({ worst: [{ championKey: '1' }], best: [] })
    expect(extremes([], [])).toEqual({ worst: [], best: [] })
  })
})

describe('todas as matchups de ADC', () => {
  const page = buildChampionPage({
    championKey: '222',
    championId: 'Jinx',
    lane: 'BOTTOM',
    poolLanes: [],
    eloLanes: ['BOTTOM'],
    adcKeys: new Set(['222', '51', '895', '235']),
    matches: [],
    overview: null,
    counters: { avgWr: 50, wr: 50, vs: { '51': { vsWr: 51, n: 30000 }, '895': { vsWr: 47, n: 40 }, '99': { vsWr: 49, n: 2000 }, '1': { vsWr: 40, n: 20 } } },
    team: null,
    sd: null,
    csTarget: 7,
    names: {},
  })
  it('traz todo ADC, mesmo com poucos jogos ou sem dados, e nunca o próprio campeão', () => {
    expect(page.enemyAdcs.filter((e) => e.adc).map((e) => [e.championKey, e.wr, e.fewGames])).toEqual([
      ['51', 51, false],
      ['895', 47, true],
      ['235', null, true],
    ])
  })
  it('separa quem não é ADC e tira os raros', () => {
    expect(page.enemyAdcs.filter((e) => !e.adc).map((e) => e.championKey)).toEqual(['99'])
    expect(page.lanes).toEqual(['BOTTOM'])
  })
})
