import { describe, expect, it, vi } from 'vitest'
import { analyzeMatch } from '../shared/analysis'
import { monthCalendar, queueOf } from '../shared/calendar'
import { championRecords, mergeMatches, personalVs } from '../shared/personal'
import type { ChampionSummary, MatchRecord, OtpBuild, OtpPlayer, StaticData } from '../shared/types'
import { DEFAULT_SETTINGS } from '../shared/types'
import { adaptBuild } from '../electron/services/adaptBuild'
import { BuildService, type BuildImporter } from '../electron/services/buildService'
import { adviseStyles, buildStyles, styleOf } from '../electron/services/buildStyles'
import { suggestBans } from '../electron/services/draftEngine'
import { normalize } from '../electron/services/localStore'
import { importMatches, toMatchRecord, type LcuGameDetail } from '../electron/services/matchImport'
import { parseBuildVariants, type OtpBuilds } from '../electron/services/providers/otpBuilds'
import { buyAlert } from '../electron/services/threatEngine'
import { buildShopping, itemShopping, missingPrice, startShopping } from '../electron/services/shopping'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const C = (id: string, key: string, tags: string[] = ['Fighter']): ChampionSummary => ({
  id, key, name: id, title: '', tags, image: '', info: { attack: 5, defense: 5, magic: 5, difficulty: 5 },
})
const it_ = (gold: number, tags: string[] = [], from: number[] = []) => ({ name: '', gold, image: '', tags, from })
const sd: StaticData = {
  version: 'x',
  items: {
    // Peças
    '1036': it_(350, ['Damage']),
    '1037': it_(875, ['Damage']),
    '1038': it_(1300, ['Damage']),
    '1018': it_(600, ['CriticalStrike']),
    '1001': it_(300, ['Boots']),
    '1055': it_(450, ['Damage']),
    '2003': it_(50, ['Consumable']),
    // Itens
    '3031': it_(3500, ['Damage', 'CriticalStrike'], [1038, 1037, 1018]),
    '3006': it_(1100, ['Boots', 'AttackSpeed'], [1001]),
    '3158': it_(900, ['Boots'], [1001]),
    '3111': it_(1250, ['Boots', 'SpellBlock'], [1001]),
    '3047': it_(1200, ['Boots', 'Armor'], [1001]),
    '3033': it_(3300, ['Damage', 'CriticalStrike', 'AntiHeal']),
    '3036': it_(3300, ['Damage', 'CriticalStrike']),
    '3094': it_(2650, ['CriticalStrike', 'AttackSpeed']),
    '3072': it_(3400, ['Damage']),
    '3142': it_(2800, ['Damage', 'Lethality']),
    '6697': it_(3000, ['Damage', 'Lethality']),
    '6692': it_(2900, ['Damage']),
    '3053': it_(3200, ['Damage', 'Health']),
    '6333': it_(3300, ['Damage', 'Armor']),
  },
  spells: {}, runes: {}, abilities: {},
}
const build = (o: Partial<OtpBuild>): OtpBuild => ({
  runes: null, spells: null, startItems: [], boots: null, coreItems: [], situational: [], skillOrder: [], games: 0, winRate: 50, ...o,
} as OtpBuild)

describe('lista de compras', () => {
  it('desconta as peças do inventário e marca o que o ouro paga', () => {
    expect(missingPrice(3031, [], sd)).toBe(3500)
    expect(missingPrice(3031, [1038], sd)).toBe(2200)
    const l = itemShopping(3031, [1038], 1000, sd)!
    expect(l).toMatchObject({ missing: 2200, canFinish: false, combine: 725 })
    expect(l.parts.map((p) => [p.id, p.status])).toEqual([[1037, 'first'], [1018, 'wait'], [1038, 'owned']])
    expect(itemShopping(3031, [1038, 1037, 1018], 725, sd)).toMatchObject({ missing: 725, canFinish: true })
  })

  it('o aviso da faixa usa a mesma conta, inclusive com peças de peças', () => {
    const deep: StaticData = { ...sd, items: { ...sd.items, '9001': it_(1300, [], [1036]), '9002': it_(3000, [], [9001]) } }
    expect(buyAlert(9002, 2650, [1036], deep)).toEqual({ itemId: 9002, full: true })
    expect(buyAlert(9002, 950, [1036], deep)).toEqual({ itemId: 9001, full: false })
    expect(buyAlert(9002, 100, [1036], deep)).toBeNull()
  })

  it('começo da partida conta as poções e some depois de comprar', () => {
    const l = startShopping([1055, 2003], [{ id: 1055, count: 1 }], 50, sd)!
    expect(l.missing).toBe(50)
    expect(l.parts.find((p) => p.id === 1055)?.status).toBe('owned')
    const a = { loading: false, gold: 500, nextId: 3031, startItems: [1055, 2003], boots: 3006, sd }
    expect(buildShopping({ ...a, gameTime: 20, inventory: [] })?.kind).toBe('start')
    expect(buildShopping({ ...a, gameTime: 20, inventory: [{ id: 1055, count: 1 }, { id: 2003, count: 1 }] })?.kind).toBe('item')
  })

  it('lembra da bota só depois dos 4 min e enquanto você não tem uma', () => {
    const a = { loading: false, gold: 900, nextId: 3031, startItems: [], boots: 3006, sd }
    expect(buildShopping({ ...a, gameTime: 200, inventory: [] })?.boots).toBeNull()
    expect(buildShopping({ ...a, gameTime: 300, inventory: [{ id: 1001, count: 1 }] })?.boots).toEqual({ id: 3006, price: 800, afford: true })
    expect(buildShopping({ ...a, gameTime: 300, inventory: [{ id: 3006, count: 1 }] })?.boots).toBeNull()
  })
})

describe('build adaptada', () => {
  const jinx = C('Jinx', '222', ['Marksman'])
  const healers = [C('Aatrox', '266'), C('Soraka', '16', ['Support']), C('Ahri', '103', ['Mage']), C('Ashe', '22', ['Marksman'])]
  const base = build({ boots: 3006, coreItems: [3031, 3094, 3036] })
  const run = (owned: number[], reverted: number[] = [], enemies = healers) => adaptBuild({ build: base, me: jinx, enemies, owned, reverted: new Set(reverted), sd })

  it('troca o item incompatível por anti-cura e diz o motivo', () => {
    const r = run([])
    expect(r.build.coreItems).toEqual([3031, 3094, 3033])
    expect(r.swaps).toMatchObject([{ slot: 'core', from: 3036, to: 3033, reason: 'contra cura', active: true }])
    expect(r.build.boots).toBe(3006)
  })
  it('a troca continua depois que você compra o item novo', () => {
    expect(run([3031, 3033]).build.coreItems).toEqual([3031, 3094, 3033])
  })
  it('não troca o que você já comprou', () => {
    expect(run([3036]).swaps).toEqual([])
  })
  it('desfazer volta ao item original, mas a opção continua na lista', () => {
    const r = run([], [3033])
    expect(r.build.coreItems).toEqual(base.coreItems)
    expect(r.swaps[0].active).toBe(false)
  })
  it('sem o time inimigo completo, não mexe', () => {
    expect(run([], [], healers.slice(0, 2)).swaps).toEqual([])
  })
})

const mono = (variants: OtpBuild[]): OtpPlayer => ({
  id: 'p', kind: 'Mono', playRate: null, proStreamer: null, vsComp: null, name: 'p', tag: '', alias: null, region: 'KR', tier: '', lp: 0, games: 100, winRate: 55, rank: 1,
  build: variants[0], variants,
})
const red = build({ coreItems: [6692, 3053, 6333], games: 60, winRate: 55 })
const blue = build({ coreItems: [3142, 6697, 6692], games: 40, winRate: 50 })
const kayn = C('Kayn', '141')

describe('estilos de build', () => {
  it('classifica pela maioria dos itens e separa os estilos', () => {
    expect(styleOf(red.coreItems, sd)).toBe('fighter')
    expect(styleOf(blue.coreItems, sd)).toBe('lethality')
    const { styles, players } = buildStyles([mono([red, blue])], kayn, sd)
    expect(styles.map((s) => [s.label, s.share, s.winRate])).toEqual([['Kayn vermelho', 60, 55], ['Kayn azul', 40, 50]])
    expect(players.map((p) => p.id)).toEqual(['style-fighter', 'style-lethality'])
  })
  it('com um estilo só (ou o outro raro), não mostra nada', () => {
    expect(buildStyles([mono([red])], kayn, sd).styles).toEqual([])
    expect(buildStyles([mono([red, { ...blue, games: 5 }])], kayn, sd).styles).toEqual([])
  })
  it('recomenda conforme o time inimigo', () => {
    const { styles } = buildStyles([mono([red, blue])], kayn, sd)
    const front = [C('Ornn', '516', ['Tank']), C('Alistar', '12', ['Tank']), C('Amumu', '32', ['Tank'])]
    expect(adviseStyles(styles, front).find((s) => s.recommended)?.id).toBe('fighter')
    expect(adviseStyles(styles, []).some((s) => s.recommended)).toBe(false)
  })
  it('lê as builds separadas do DeepLoL', () => {
    const raw = JSON.parse(readFileSync(join(__dirname, 'fixtures', 'deeplol_build_azir.json'), 'utf8'))
    const v = parseBuildVariants(raw, '268', 'Middle')
    expect(v.length).toBeGreaterThan(0)
    for (const b of v) expect(b.games).toBeGreaterThan(0)
  })

  const service = (remembered: 'lethality' | null, settings = {}) => {
    const lcu = {
      connected: true, getRegion: async () => 'BR', importRunePage: vi.fn(async () => undefined), setSpells: vi.fn(async () => undefined), writeItemSet: vi.fn(async () => undefined),
    } satisfies BuildImporter
    const otp = { lastError: null, topPlayers: async () => [mono([red, blue])] } as unknown as OtpBuilds
    const svc = new BuildService(otp, lcu, () => [kayn], () => ({ ...DEFAULT_SETTINGS, autoImportRunes: false, itemSetInShop: true, ...settings }), () => undefined, () => null, async () => sd, null, () => remembered)
    return { svc, lcu }
  }
  it('começa no estilo lembrado e não manda as variantes para a tela', async () => {
    const { svc } = service('lethality')
    const b = await svc.load('141', 'JUNGLE')
    expect(svc.selectedPlayer()?.id).toBe('style-lethality')
    expect(b.styles).toHaveLength(2)
    expect(b.players.every((p) => !('variants' in p))).toBe(true)
  })
  it('trocar o estilo com o campeão travado atualiza a loja; fora da Seleção, não', async () => {
    const { svc, lcu } = service(null)
    await svc.load('141', 'JUNGLE')
    await svc.chooseStyle('lethality')
    expect(svc.selectedPlayer()?.id).toBe('style-lethality')
    expect(lcu.writeItemSet).not.toHaveBeenCalled()
    svc.onDraft({ myChampionKey: '141', myLane: 'JUNGLE', demo: false, enemies: [], allies: [{ isMe: true, championKey: '141', hover: false }] } as never)
    await vi.waitFor(() => expect(lcu.writeItemSet).toHaveBeenCalledTimes(1))
    await svc.chooseStyle('fighter')
    expect(lcu.writeItemSet).toHaveBeenCalledTimes(2)
  })
})

const M = (o: Partial<MatchRecord>): MatchRecord => ({
  at: 0, championKey: '222', lane: 'BOTTOM', enemyKey: '119', win: true, kills: 5, deaths: 5, assists: 5, cs: 210, durationSec: 1800, mode: 'SR', buildLabel: null, ...o,
} as MatchRecord)

describe('histórico pessoal', () => {
  const lost = [1, 2, 3, 4].map((i) => M({ at: i * 1e7, win: i === 1, deaths10: 2, buildLabel: i === 1 ? 'Mono' : null }))
  it('soma o desempenho por campeão e marca quem dá trabalho', () => {
    expect(personalVs(lost)['119']).toMatchObject({ games: 4, wins: 1, deaths10: 2, hard: true, winBuild: 'Mono' })
    expect(personalVs(lost.slice(0, 2))['119'].hard).toBe(false)
  })
  it('não conta a mesma partida duas vezes', () => {
    expect(mergeMatches([M({ at: 1e9 })], [M({ at: 1e9 + 60_000, gameId: 1 }), M({ at: 2e9, gameId: 2 })]).map((m) => m.at)).toEqual([2e9, 1e9])
  })
  it('o ban sugere quem te dá trabalho mesmo sem counter geral', () => {
    const champs = { '222': C('Jinx', '222'), '119': C('Draven', '119') }
    const view = { laneList: () => null, counters: () => null, team: () => null } as never
    const pool = [{ championKey: '222', tier: 1 as const, lanes: ['BOTTOM' as const], tags: [], conditions: [], addedAt: 0 }]
    const bans = suggestBans(pool, 'BOTTOM', view, new Set(), champs, 3, personalVs(lost))
    expect(bans[0]).toMatchObject({ championKey: '119', personal: { wins: 1, losses: 3 } })
    expect(bans[0].reason).toContain('Te dá trabalho')
    expect(suggestBans(pool, 'BOTTOM', view, new Set(['119']), champs, 3, personalVs(lost))).toEqual([])
  })
  it('dados salvos antigos continuam abrindo e lixo é descartado', () => {
    const d = normalize({ history: [M({ at: 5 })], styles: { '141': 'fighter', '1': 'xx' } } as never)
    expect(d.history).toHaveLength(1)
    expect(d).toMatchObject({ imported: [], importSince: 0, styles: { '141': 'fighter' } })
    expect(d.settings.overlayAdaptBuild).toBe(true)
    expect(d.settings.overlayBlocks.shopping).toBe(true)
  })
})

describe('importação do cliente', () => {
  const part = (championId: number, teamId: number, smite = false) => ({ championId, teamId, spell1Id: smite ? 11 : 4, spell2Id: 7, stats: { win: teamId === 100, kills: 3, deaths: 2, assists: 7, totalMinionsKilled: 200, neutralMinionsKilled: 10 } })
  const dist = Object.fromEntries(
    ([['222', 'BOTTOM'], ['412', 'UTILITY'], ['516', 'TOP'], ['64', 'JUNGLE'], ['268', 'MIDDLE'], ['119', 'BOTTOM'], ['16', 'UTILITY'], ['58', 'TOP'], ['234', 'JUNGLE'], ['103', 'MIDDLE']] as const).map(([k, l]) => [k, { [l]: 100 }]),
  ) as never
  const game: LcuGameDetail = {
    gameId: 7, queueId: 420, gameCreation: 1e12, gameDuration: 1800,
    participants: [part(222, 100), part(412, 100), part(516, 100), part(64, 100, true), part(268, 100), part(119, 200), part(16, 200), part(58, 200), part(234, 200, true), part(103, 200)],
  }
  it('acha a sua rota e o campeão oponente', () => {
    expect(toMatchRecord(game, { championId: 222, teamId: 100 }, dist)).toMatchObject({ championKey: '222', lane: 'BOTTOM', enemyKey: '119', win: true, cs: 210, gameId: 7, at: 1e12 + 1_800_000 })
  })
  it('ignora ARAM, remake, repetidas e as de antes de você apagar o histórico', async () => {
    expect(toMatchRecord({ ...game, queueId: 450 }, { championId: 222 }, dist)).toBeNull()
    expect(toMatchRecord({ ...game, gameDuration: 200 }, { championId: 222 }, dist)).toBeNull()
    const detail = vi.fn(async () => game)
    const list = async () => [game, game]
    expect(await importMatches({ list, detail, dist, known: new Set(), since: 0 })).toHaveLength(1)
    expect(await importMatches({ list, detail, dist, known: new Set([7]), since: 0 })).toHaveLength(0)
    expect(await importMatches({ list, detail, dist, known: new Set(), since: 2e12 })).toHaveLength(0)
    expect(detail).toHaveBeenCalledTimes(1)
  })
})

describe('análise e calendário', () => {
  const past = [1, 2, 3, 4].map((i) => M({ at: i, deaths10: 1 }))
  it('compara com a sua média e escolhe um foco', () => {
    const a = analyzeMatch(M({ at: 99, win: false, cs: 270, deaths10: 4, goldDiff10: -800, goldDiff: -900 }), past, { enemyName: 'Draven', csTarget: 7 })!
    expect(a.good[0].title).toBe('9,0 CS/min')
    expect(a.bad.map((b) => b.title)).toContain('4 mortes até 10 min')
    expect(a.focus?.title).toContain('1 morte')
    expect(a.summary).toMatch(/^Você farmou acima da sua média, mas .*A lane pesou/)
  })
  it('não cobra CS de suporte', () => {
    const a = analyzeMatch(M({ at: 99, lane: 'UTILITY', cs: 20 }), past, { enemyName: null, csTarget: 7 })
    expect(a?.bad ?? []).toEqual([])
  })
  it('monta o mês com PDL por dia', () => {
    const at = (d: number, h = 12) => new Date(2026, 11, d, h).getTime()
    const lp = (delta: number) => ({ queue: 'SOLO', delta }) as never
    const c = monthCalendar([M({ at: at(3), lp: lp(20) }), M({ at: at(3, 15), win: false, lp: lp(-15) }), M({ at: at(5), queueId: 440 }), M({ at: new Date(2026, 10, 30).getTime() })], 2026, 11)
    expect(c.lead).toBe(2) // 1/12/2026 é terça
    expect(c.days).toHaveLength(31)
    expect(c.days[2]).toMatchObject({ wins: 1, losses: 1, lp: 5 })
    expect(c.days[4].lp).toBeNull()
    expect(c.total).toMatchObject({ wins: 2, losses: 1, lp: 5 })
    expect(queueOf(c.days[4].matches[0])).toBe('FLEX')
  })
})

describe('card do Hub', () => {
  it('conta todo o histórico em Summoner\u2019s Rift e guarda as últimas 5 em ordem', () => {
    const m = (at: number, win: boolean | null, mode: MatchRecord['mode'] = 'SR', championKey = '145') =>
      ({ at, win, mode, championKey, lane: 'BOTTOM', enemyKey: null, kills: 1, deaths: 1, assists: 1, cs: 100, durationSec: 1500, buildLabel: null }) as MatchRecord
    const r = championRecords([m(9, true), m(8, false), m(7, null), m(6, true), m(5, true), m(4, true, 'ARAM'), m(3, false), m(2, true), m(1, false, 'SR', '222')])
    expect(r['145']).toMatchObject({ games: 6, wins: 4 })
    expect(r['145'].last.map((x) => x.at)).toEqual([3, 5, 6, 8, 9])
    expect(r['222']).toMatchObject({ games: 1, wins: 0 })
    expect(r['51']).toBeUndefined()
  })
})
