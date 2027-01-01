import type { MonoGame } from '../electron/services/providers/monoGames'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { skillProgress } from '../shared/skills'
import { DEFAULT_SETTINGS, type ChampionSummary, type DraftState, type OtpBuild, type OtpPlayer, type StaticData } from '../shared/types'
import { BuildService, type BuildImporter } from '../electron/services/buildService'
import { popularBuild } from '../electron/services/buildVariants'
import type { MatchupStats } from '../electron/services/providers/matchupStats'
import { completeSkillOrder, OtpBuilds, parseMasterBuild } from '../electron/services/providers/otpBuilds'

const order = [...'QWEQQRQEQEREEWWRWW']
const nextOf = (o: string[], levels: Record<string, number>, level: number) => {
  const n = skillProgress(o, levels, level).next
  return n === null ? null : o[n]
}

describe('próxima skill', () => {
  it('segue a ordem da build ponto a ponto, do 1 ao 18', () => {
    const levels: Record<string, number> = { Q: 0, W: 0, E: 0, R: 0 }
    order.forEach((s, i) => {
      expect(nextOf(order, levels, i + 1)).toBe(s)
      levels[s] += 1
    })
    expect(nextOf(order, levels, 18)).toBeNull()
  })

  it('se você upou fora da ordem, pede o ponto da build que faltou', () => {
    // A build pede Q W E; você fez Q W W. Contar só os pontos daria Q.
    expect(nextOf(order, { Q: 1, W: 2, E: 0, R: 0 }, 4)).toBe('E')
  })

  it('a ult no 6 não espera ponto atrasado', () => {
    expect(nextOf(order, { Q: 3, W: 2, E: 0, R: 0 }, 6)).toBe('R')
  })

  it('não pede o que o jogo não deixa upar', () => {
    // Nível 4: o 3º ponto do Q só abre no 5.
    expect(nextOf([...'QQQWE'], { Q: 2, W: 0, E: 0, R: 0 }, 4)).toBe('W')
  })
})

describe('completeSkillOrder', () => {
  it('sem dados não inventa ordem', () => expect(completeSkillOrder([], [])).toEqual([]))
  it('só com a prioridade, monta uma ordem que o jogo aceita', () => {
    const o = completeSkillOrder([], ['E', 'Q', 'W'])
    expect(o.join('')).toBe('EQWEEREQEQRQQWWRWW')
  })
  it('ult atrasada na amostra entra no nível seguinte, e não só no 16', () => {
    const o = completeSkillOrder([...'QWEQQRQEQEE'], ['Q', 'E', 'W'])
    expect(o[11]).toBe('R')
    expect(o.filter((s) => s === 'R')).toHaveLength(3)
  })
})

it('build do player: a ordem usada é a que maximiza na prioridade mostrada', () => {
  const n = { Q: 1, W: 2, E: 3, R: 4 } as Record<string, number>
  const seq = (s: string) => [...s].map((c) => n[c])
  const raw = {
    data: [{ champion_id: 110, data_list: [{ version: 'All', lane: 'Bot', build_detail: [{
      rune_main: 0, core_item: 0, games: 9, win_rate: 0.5,
      skill_master_seq: [{ games: 5, skill: seq('WQE') }, { games: 4, skill: seq('QWE') }],
      skill_build: [{ games: 4, skill: seq('QWEQQRQWQWR') }, { games: 3, skill: seq('WQEWWRWQWQR') }],
    }] }] }],
  }
  const b = parseMasterBuild(raw, '110', 'Bot')!
  expect(b.skillPriority.join('')).toBe('WQE')
  expect(b.skillOrder.slice(0, 11).join('')).toBe('WQEWWRWQWQR')
})

const B = (core: number[], early: string, prio: string): OtpBuild => ({
  games: 0, winRate: 55, runes: null, spells: null, startItems: [], boots: null, coreItems: core, situational: [],
  skillPriority: [...prio], skillOrder: completeSkillOrder([...early], [...prio]),
})
const P = (id: string, games: number, build: OtpBuild): OtpPlayer => ({
  id, kind: 'Mono', playRate: 0.8, proStreamer: null, vsComp: null, name: id, tag: '', alias: null,
  region: 'KR', tier: 'CHALLENGER', lp: 1000, games, winRate: 55, rank: 1, build,
})

it('mais popular: a skill vem de quem usa os itens da build', () => {
  // Dois jeitos de jogar: os itens 1-2-3 vencem, mas a prioridade mais comum no geral é a da outra build.
  const pop = popularBuild([
    P('a', 100, B([1, 2, 3], 'WQEWWR', 'WQE')),
    P('b', 100, B([1, 2, 3], 'WQEWWR', 'WQE')),
    P('c', 70, B([4, 5, 6], 'QWEQQR', 'QWE')),
    P('d', 70, B([7, 8, 9], 'QWEQQR', 'QWE')),
    P('e', 70, B([10, 11, 12], 'QWEQQR', 'QWE')),
  ])!
  expect(pop.build!.coreItems).toEqual([1, 2, 3])
  expect(pop.build!.skillPriority.join('')).toBe('WQE')
  expect(pop.build!.skillOrder.join('')).toMatch(/^WQEWWR/)
})

const monoGames = (id: string): MonoGame[] =>
  Array.from({ length: 10 }, (_, i) => ({
    id: `${id}${i}`, at: 0, lane: 'BOTTOM', win: true, enemies: { BOTTOM: '51' }, spells: [4, 7], buys: [[9, 12]], skills: 'WQEWWRWQWQR',
    runes: { primaryStyleId: 8000, subStyleId: 8300, selectedPerkIds: [8021, 9111, 9103, 8017, 8304, 8345, 5005, 5008, 5011] },
  }))

describe('a build escolhida continua valendo', () => {
  const champ = (id: string, key: string): ChampionSummary => ({ id, key, name: id, title: '', tags: ['Marksman'], image: '', info: { attack: 5, defense: 5, magic: 5, difficulty: 5 } })
  const players = [P('a', 200, B([1, 2, 3], 'QWEQQR', 'QWE')), P('b', 100, B([1, 2, 3], 'QWEQQR', 'QWE'))]
  const summary = { skillpriority: { id: 'WQE', n: 1, wr: 50 }, skillorder: { id: 213224, n: 1, wr: 50 }, items: { item1: { id: 9, n: 1, wr: 50 } } }

  function setup(settings = {}, topPlayers: () => OtpPlayer[] = () => players) {
    const otp = new OtpBuilds(join(tmpdir(), 'x'), async () => new Response('', { status: 404 }))
    otp.topPlayers = async () => topPlayers()
    const lola = {
      matchup: async () => ({ wr: 50, n: 500, pick: summary, win: null, time: {} }),
      counters: async () => null, aram: async () => null, arena: async () => null,
    } as unknown as Pick<MatchupStats, 'matchup' | 'aram' | 'arena' | 'counters'>
    const lcu: BuildImporter = { connected: true, getRegion: async () => null, importRunePage: async () => {}, setSpells: async () => {}, writeItemSet: async () => {} }
    const sd = { version: 'x', spells: {}, runes: {}, abilities: {}, items: {} } as unknown as StaticData
    return new BuildService(otp, lcu, () => [champ('Varus', '110'), champ('Caitlyn', '51')], () => ({ ...DEFAULT_SETTINGS, ...settings }), () => undefined, () => null, async () => sd, lola, undefined, { games: async (p) => monoGames(p.id) })
  }
  const flush = () => new Promise((r) => setTimeout(r, 5))
  const draft = (enemy: string | null, hover = false) =>
    ({
      demo: false, myChampionKey: '110', myLane: 'BOTTOM', allies: [{ isMe: true, championKey: '110', hover }],
      enemies: enemy ? [{ championKey: enemy, isLaneOpponent: true, hover: false }] : [],
    }) as unknown as DraftState

  it('sem escolha sua, a build vs oponente ainda entra sozinha', async () => {
    const svc = setup()
    await svc.load('110', 'BOTTOM')
    svc.setOpponent('51')
    await flush()
    expect(svc.selectedPlayer()?.id).toBe('vs')
  })

  it('a primeira da lista, escolhida por você, não é trocada pela vs oponente', async () => {
    const svc = setup()
    await svc.load('110', 'BOTTOM')
    svc.selectPlayer(0)
    svc.setOpponent('51')
    await flush()
    expect(svc.getBuilds()!.players.some((p) => p.id === 'vs')).toBe(true)
    expect(svc.selectedPlayer()?.id).toBe('popular')
  })

  it('a build importada ao travar também fica', async () => {
    const svc = setup({ itemSetInShop: true })
    svc.onDraft(draft(null))
    await flush()
    svc.onDraft(draft('51'))
    await flush()
    expect(svc.selectedPlayer()?.id).toBe('popular')
  })

  it('rota diferente na partida: recarrega e mantém a escolha, mesmo fora da lista nova', async () => {
    let list = players
    const svc = setup({}, () => list)
    await svc.load('110', 'BOTTOM')
    svc.selectPlayer(svc.getBuilds()!.players.findIndex((p) => p.id === 'b'))
    svc.onDraft(null)
    list = [P('z', 90, B([4], 'EQWEER', 'EQW'))]
    await svc.load('110', 'MIDDLE')
    expect(svc.selectedPlayer()?.id).toBe('b')
  })

  it('na Seleção seguinte a escolha antiga não vale mais', async () => {
    const svc = setup()
    svc.onDraft(draft(null, true))
    await flush()
    svc.selectPlayer(1)
    const chosen = svc.selectedPlayer()?.id
    svc.onDraft(null)
    svc.onDraft(draft(null, true))
    await flush()
    expect(chosen).not.toBe('popular')
    expect(svc.selectedPlayer()?.id).toBe('popular')
  })
})
