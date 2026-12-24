import { describe, expect, it } from 'vitest'
import type { ChampionSummary, DraftSlot } from '../shared/types'
import { analyzeBotLane, botLaneScore } from '../electron/services/botLane'
import { botDuo } from '../electron/services/threatEngine'

const champ = (key: string, id: string, tags: string[]) => ({ key, id, name: id, tags, image: `${id}.png` }) as unknown as ChampionSummary
const champs: Record<string, ChampionSummary> = {
  '222': champ('222', 'Jinx', ['Marksman']),
  '412': champ('412', 'Thresh', ['Support']),
  '145': champ('145', 'Kaisa', ['Marksman']),
  '111': champ('111', 'Nautilus', ['Tank', 'Support']),
  '201': champ('201', 'Braum', ['Support']),
  '26': champ('26', 'Zilean', ['Support']),
  '161': champ('161', 'Velkoz', ['Mage', 'Support']),
}
const slot = (cellId: number, key: string | null, lane: DraftSlot['lane'], extra: Partial<DraftSlot> = {}): DraftSlot => ({
  cellId, championKey: key, hover: false, lane, laneFromOverride: false, laneFromClient: true, isMe: false, isLaneOpponent: false, name: null, ...extra,
})

// avgWr 51,6 → descontar 1,6 de tudo.
const stats = {
  counters: async (slug: string, lane: string, vs: string) => {
    if (slug !== 'jinx') return null
    if (vs === 'BOTTOM') return { avgWr: 51.6, wr: 52.8, vs: { '145': { vsWr: 54.5, n: 58994 } } }
    return { avgWr: 51.6, wr: 52.8, vs: { '111': { vsWr: 54.2, n: 29347 }, '26': { vsWr: 49.3, n: 8963 }, '201': { vsWr: 53, n: 5000 }, '161': { vsWr: 50.4, n: 9842 } } }
  },
  team: async (slug: string) => {
    if (slug === 'jinx') return { byLane: { UTILITY: { '412': { vsWr: 54.5, n: 62873 }, '201': { vsWr: 56.5, n: 20906 }, '26': { vsWr: 50, n: 3000 } } } }
    if (slug === 'kaisa') return { byLane: { UTILITY: { '111': { vsWr: 50.2, n: 132210 } } } }
    return null
  },
} as never

describe('bot lane 2v2', () => {
  it('monta as quatro linhas, a nota e a dica', async () => {
    const allies = [slot(1, '222', 'BOTTOM', { isMe: true }), slot(2, '412', 'UTILITY')]
    const enemies = [slot(6, '145', 'BOTTOM'), slot(7, '111', 'UTILITY')]
    const r = await analyzeBotLane({ myLane: 'BOTTOM', myKey: '222', allies, enemies, unavailable: new Set() }, stats, champs)
    expect(r!.lines.map((l) => [l.id, l.wr])).toEqual([
      ['vsAdc', 52.9],
      ['vsSup', 52.6],
      ['duo', 52.9],
      ['theirDuo', 48.6],
    ])
    // média de (2,9 + 2,6 + 2,9 + 1,4) / 4 = 2,45
    expect(r!.score).toBe(52.5)
    expect(r!.verdict).toBe('ALLY')
    expect(r!.tip).toMatch(/a seu favor/)
    // Todos já escolheram: sem sugestões.
    expect(r!.bestPartners).toEqual([])
    expect(r!.threats).toEqual([])
  })

  it('antes do suporte escolher: sugere parceiros e bans', async () => {
    const allies = [slot(1, '222', 'BOTTOM', { isMe: true }), slot(2, null, 'UTILITY')]
    const enemies = [slot(6, '145', 'BOTTOM'), slot(7, null, 'UTILITY')]
    const r = await analyzeBotLane({ myLane: 'BOTTOM', myKey: '222', allies, enemies, unavailable: new Set(['26']) }, stats, champs)
    expect(r!.lines.map((l) => l.id)).toEqual(['vsAdc'])
    expect(r!.bestPartners.map((p) => p.championKey)).toEqual(['201', '412', '26'].filter((k) => k !== '26'))
    // Zilean está banido: fica de fora. Braum e Nautilus passam de 50%: não são ameaça.
    expect(r!.threats.map((p) => [p.championKey, p.wr])).toEqual([['161', 48.8]])
  })

  it('não analisa quem não é do bot', async () => {
    const r = await analyzeBotLane({ myLane: 'MIDDLE', myKey: '222', allies: [], enemies: [], unavailable: new Set() }, stats, champs)
    expect(r).toBeNull()
  })

  it('nota: a dupla deles conta ao contrário', () => {
    expect(botLaneScore([{ id: 'theirDuo', keys: ['1', '2'], wr: 47, games: 100 }])).toBe(53)
    expect(botLaneScore([])).toBeNull()
  })

  it('overlay: soma as duas duplas', () => {
    const p = (name: string, champion: string, team: string, position: string, k: number, d: number, a: number, items: number[]) =>
      ({ riotId: name, summonerName: name, championName: champion, rawChampionName: `game_character_displayname_${champion}`, team, position, level: 9, items: items.map((itemID) => ({ itemID, count: 1 })), scores: { kills: k, deaths: d, assists: a, creepScore: 100 } }) as never
    const me = p('eu', 'Jinx', 'ORDER', 'BOTTOM', 4, 2, 3, [1])
    const data = { allPlayers: [me, p('s', 'Thresh', 'ORDER', 'UTILITY', 0, 0, 4, [2]), p('a', 'Kaisa', 'CHAOS', 'BOTTOM', 2, 3, 1, [1]), p('b', 'Nautilus', 'CHAOS', 'UTILITY', 0, 1, 2, [])] } as never
    const sd = { items: { '1': { gold: 3000, tags: [] }, '2': { gold: 1000, tags: [] } } } as never
    const list = Object.values(champs)
    const d = botDuo(data, me, 'BOTTOM', list, sd)!
    expect(d.ally.itemGold).toBe(4000)
    expect(d.enemy.itemGold).toBe(3000)
    expect([d.ally.kills, d.ally.deaths, d.ally.assists]).toEqual([4, 2, 7])
    expect(d.enemy.sup?.championKey).toBe('111')
    expect(botDuo(data, me, 'MIDDLE', list, sd)).toBeNull()
  })
})
