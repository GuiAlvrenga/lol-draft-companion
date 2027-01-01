import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { buildReason } from '../shared/buildReasons'
import type { ChampionSummary, OtpPlayer, StaticData } from '../shared/types'
import { finishedItems, laneKind, monoPick, startOf } from '../electron/services/monoPick'
import { MonoGames, parseMonoGame, type MonoGame } from '../electron/services/providers/monoGames'
import { parseRuneOptions } from '../electron/services/providers/otpBuilds'

const C = (id: string, key: string, tags: string[]): ChampionSummary => ({ id, key, name: id, title: '', tags, image: '', info: { attack: 5, defense: 2, magic: 5, difficulty: 5 } })
const champs = [C('Aphelios', '523', ['Marksman']), C('Velkoz', '161', ['Mage']), C('Ziggs', '115', ['Mage']), C('Jhin', '202', ['Marksman']), C('Jinx', '222', ['Marksman']), C('Nautilus', '111', ['Tank']), C('Karma', '43', ['Mage']), C('Lulu', '117', ['Support'])]
const it_ = (name: string, gold: number, tags: string[] = []) => ({ name, gold, image: '', tags })
const sd = {
  version: 'x', spells: {}, abilities: {}, runes: { 8005: { name: 'PTA', icon: '' }, 8021: { name: 'Fleet', icon: '' } },
  items: { 1055: it_('Doran', 450), 2003: it_('Poção', 50, ['Consumable']), 3340: it_('Amuleto', 0), 1038: it_('B.F.', 1300), 6676: it_('Coletora', 3000), 3031: it_('Gume', 3400), 3095: it_('Canivete', 3200), 3094: it_('Canhão', 2600), 1001: it_('Botas', 300, ['Boots']), 3006: it_('Grevas', 1100, ['Boots']) },
} as unknown as StaticData

let n = 0
const game = (enemy: string, rune: number, items: number[], o: Partial<MonoGame> = {}): MonoGame => ({
  id: `g${n++}`, at: 0, lane: 'BOTTOM', win: true, enemies: { BOTTOM: enemy }, spells: [4, 21], skills: 'QWEQQRQWQWRWWEE',
  runes: { primaryStyleId: 8000, subStyleId: 8300, selectedPerkIds: [rune, 9111, 9103, 8017, 8304, 8345, 5005, 5008, 5011] },
  buys: [[1055, 1], [2003, 1], [3340, 1], [1001, 4], [1038, 8], ...items.map((id, i) => [id, 12 + i * 5] as [number, number]), [3006, 10]], ...o,
})
const P = (id: string) => ({ id, name: id, alias: null, tier: 'MASTER', lp: 900, region: 'BR' }) as unknown as OtpPlayer
const PTA = [6676, 3031]
const FLEET = [3095, 3094]
const times = <T,>(k: number, f: () => T) => Array.from({ length: k }, f)

describe('recomendação pelos Monos', () => {
  // No geral todos vão de PTA; contra Vel'Koz, 4 players trocam para Fleet com outros itens.
  const samples = ['a', 'b', 'c', 'd'].map((id, i) => ({
    player: P(id),
    games: [...times(20, () => game('202', 8005, PTA)), game('161', 8021, FLEET, { spells: [4, 7] }), ...(i < 2 ? [game('161', i ? 8005 : 8021, i ? PTA : FLEET, { spells: [4, 7] })] : [])],
  }))

  it('segue o que eles fazem contra o oponente, com os itens daquela runa', () => {
    const r = monoPick(samples, { lane: 'BOTTOM', opponentKey: '161', enemies: {} }, champs, sd)!
    expect(r.build.runes!.selectedPerkIds[0]).toBe(8021)
    expect(r.build.coreItems).toEqual(FLEET)
    expect(r.build.spells).toEqual([4, 7])
    expect(r.build.boots).toBe(3006)
    expect(r.build.startItems).toEqual([1055, 2003])
    expect(r.evidence).toMatchObject({ scope: 'opponent', opponentGames: 6, here: { games: 6, rune: 5, spells: 6 }, overall: { games: 86 }, pick: { rune: 8021, item: 3095 } })
    expect(r.evidence.players.find((p) => p.name === 'b')).toMatchObject({ games: 2, rune: 1 })
    expect(r.runeOptions.map((o) => [o.runes!.selectedPerkIds[0], o.games])).toEqual([[8021, 5], [8005, 1]])
  })

  it('contra outro oponente continua na build de sempre', () => {
    const r = monoPick(samples, { lane: 'BOTTOM', opponentKey: '202', enemies: {} }, champs, sd)!
    expect(r.build.runes!.selectedPerkIds[0]).toBe(8005)
    expect(r.build.coreItems).toEqual(PTA)
  })

  it('sem jogos contra ele, usa campeões do mesmo tipo e diz isso', () => {
    const r = monoPick(samples, { lane: 'BOTTOM', opponentKey: '115', enemies: {} }, champs, sd)!
    expect(r.evidence).toMatchObject({ scope: 'kind', kindLabel: 'magos', opponentGames: 0 })
    const p = { ...P('vs'), id: 'vs', kind: 'Vs oponente', ...r } as unknown as OtpPlayer
    expect(buildReason(p, { champ: 'Aphelios', enemy: 'Ziggs', players: [], sd })).toMatch(/^Contra magos na rota, os Monos usaram .* de 6 jogos\. Eles não jogaram contra Ziggs há pouco\.$/)
  })

  it('um player só não decide pela matchup', () => {
    const one = [{ player: P('a'), games: [...times(60, () => game('202', 8005, PTA)), ...times(6, () => game('161', 8021, FLEET))] }]
    expect(monoPick(one, { lane: 'BOTTOM', opponentKey: '161', enemies: {} }, champs, sd)!.evidence.opponentGames).toBe(6)
    const spread = [{ player: P('a'), games: [...times(300, () => game('202', 8005, PTA)), ...times(6, () => game('161', 8021, FLEET))] }]
    expect(monoPick(spread, { lane: 'BOTTOM', opponentKey: '161', enemies: {} }, champs, sd)!.build.runes!.selectedPerkIds[0]).toBe(8005)
  })

  it('com poucas partidas não recomenda nada; outra rota não conta', () => {
    expect(monoPick([{ player: P('a'), games: times(5, () => game('202', 8005, PTA)) }], { lane: 'BOTTOM', opponentKey: '202', enemies: {} }, champs, sd)).toBeNull()
    expect(monoPick(samples, { lane: 'MIDDLE', opponentKey: '202', enemies: {} }, champs, sd)).toBeNull()
  })

  it('separa item pronto de peça, e a compra inicial do resto', () => {
    const g = game('202', 8005, PTA)
    expect(finishedItems(g, sd)).toEqual(PTA)
    expect(startOf(g, sd)).toEqual([1055, 2003])
  })

  it('tipo do campeão na rota', () => {
    const k = (id: string, lane: 'BOTTOM' | 'UTILITY') => laneKind(champs.find((c) => c.id === id)!, lane)
    expect([k('Ziggs', 'BOTTOM'), k('Jhin', 'BOTTOM'), k('Nautilus', 'UTILITY'), k('Karma', 'UTILITY'), k('Lulu', 'UTILITY')]).toEqual(['mage', 'marksman', 'tank', 'poke', 'enchanter'])
  })
})

describe('partidas dos Monos (DeepLoL)', () => {
  const at = Math.floor(Date.now() / 1000) - 3600
  const raw = (id: string, queue = 420) => ({
    match_basic_dict: { match_id: id, queue_id: queue, creation_timestamp: at, is_remake: false },
    participants_list: [
      { puu_id: 'me', champion_id: 523, side: 'BLUE', position: 'Bot', is_win: true, spell_id_dict: { spell_1: 4, spell_2: 21 }, rune_detail_dict: { perk_0: 8005, perk_1: 9111, perk_2: 9103, perk_3: 8017, perk_4: 8304, perk_5: 8345, perk_primary_style: 8000, perk_sub_style: 8300, stat_perk_0: 5001, stat_perk_1: 5008, stat_perk_2: 5005 }, item_seq_list: [{ minute: 1, item_id: 1055, type: 'ITEM_PURCHASED' }, { minute: 9, item_id: 1055, type: 'ITEM_SOLD' }], skill_seq_list: [{ skill_id: 2, type: 'NORMAL' }, { skill_id: 1, type: 'NORMAL' }] },
      { puu_id: 'x', champion_id: 145, side: 'BLUE', position: 'Middle' },
      { puu_id: 'y', champion_id: 161, side: 'RED', position: 'Bot' },
      { puu_id: 'z', champion_id: 111, side: 'RED', position: 'Supporter' },
    ],
  })

  it('resume a partida do ponto de vista do player', () => {
    const g = parseMonoGame(raw('BR1_1'), 'me', '523')!
    expect(g).toMatchObject({ lane: 'BOTTOM', win: true, enemies: { BOTTOM: '161', UTILITY: '111' }, spells: [4, 21], buys: [[1055, 1]], skills: 'WQ' })
    expect(g.runes.selectedPerkIds).toEqual([8005, 9111, 9103, 8017, 8304, 8345, 5005, 5008, 5001])
    expect(parseMonoGame(raw('BR1_1', 450), 'me', '523')).toBeNull()
    expect(parseMonoGame(raw('BR1_1'), 'me', '222')).toBeNull()
  })

  it('baixa cada partida uma vez e tenta de novo só a que falhou', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'monos-'))
    let broken = true
    const fetcher = vi.fn(async (url: string) => {
      const u = new URL(url)
      if (u.pathname.endsWith('/matches')) return Response.json({ match_id_list: ['BR1_1', 'BR1_2'].map((match_id) => ({ match_id, match_creation_time: at })) })
      const id = u.searchParams.get('match_id')!
      return id === 'BR1_2' && broken ? new Response('', { status: 500 }) : Response.json(raw(id))
    })
    const me = { id: 'me', region: 'BR' }
    expect(await new MonoGames(dir, fetcher).games(me, '523')).toHaveLength(1)
    expect(fetcher.mock.calls[0][0]).toContain('platform_id=BR1')
    broken = false
    fetcher.mockClear()
    expect(await new MonoGames(dir, fetcher).games(me, '523')).toHaveLength(2)
    expect(fetcher.mock.calls.filter(([u]) => u.includes('match-cached'))).toHaveLength(1)
    fetcher.mockClear()
    expect(await new MonoGames(dir, fetcher).games(me, '523')).toHaveLength(2)
    expect(fetcher).not.toHaveBeenCalled()
  })
})

describe('runas de cada Mono', () => {
  it('uma build por runa, sem misturar com os itens de outra', () => {
    const b = (rune_main: number, games: number, items: number[]) => ({ rune_main, core_item: items[0], games, win_rate: 0.5, rune: { rune_main: [8000, rune_main, 9111, 9103, 8017], rune_sub: [8300, 8304, 8345], rune_stat: [5005, 5008, 5011] }, item_build_3: [{ games, items }] })
    const raw = { data: [{ champion_id: 523, data_list: [{ version: 'All', lane: 'Bot', build_detail: [{ ...b(0, 39, [6676, 3031, 3046]), core_item: 0 }, b(8021, 14, [3095, 3094, 3036]), b(8005, 19, [6676, 3031, 3046]), b(8005, 6, [3031, 6676, 3046])] }] }] }
    const out = parseRuneOptions(raw, '523', 'Bot')
    expect(out.map((o) => [o.runes!.selectedPerkIds[0], o.games, o.coreItems])).toEqual([[8005, 25, [6676, 3031, 3046]], [8021, 14, [3095, 3094, 3036]]])
  })
})
