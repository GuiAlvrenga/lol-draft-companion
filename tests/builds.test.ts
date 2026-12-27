import { readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type { ChampionSummary, DraftState, OtpBuild, Settings } from '../shared/types'
import { DEFAULT_SETTINGS } from '../shared/types'
import { BuildService, itemSetBlocks, type BuildImporter } from '../electron/services/buildService'
import { completeSkillOrder, orderShards, OtpBuilds, parseMasterBuild, rankRows } from '../electron/services/providers/otpBuilds'

const fx = (f: string) => JSON.parse(readFileSync(join(__dirname, 'fixtures', f), 'utf8'))

function deeplolFetcher() {
  return vi.fn(async (url: string) => {
    const u = new URL(url)
    if (u.pathname.endsWith('/mastery_rank')) {
      // Só KR tem Monos de Azir no fixture.
      return Response.json(u.searchParams.get('platform_id') === 'KR' ? fx('deeplol_rank_azir_kr.json') : { data_list: [] })
    }
    if (u.pathname.endsWith('/master_build')) return Response.json(fx('deeplol_build_azir.json'))
    if (u.pathname.endsWith('/summoner/summoner'))
      return Response.json({ summoner_basic_info_dict: { profile_id: 7, pro_streamer_info_dict: { pro_team_al: '-' } } })
    return new Response('', { status: 404 })
  })
}

describe('parseMasterBuild', () => {
  const build = parseMasterBuild(fx('deeplol_build_azir.json'), '268', 'Middle')!

  it('lê runas com 9 perks na ordem do cliente', () => {
    expect(build.runes).not.toBeNull()
    expect(build.runes!.selectedPerkIds).toHaveLength(9)
    const shards = build.runes!.selectedPerkIds.slice(6)
    expect([5008, 5005, 5007]).toContain(shards[0])
    expect([5008, 5010, 5001]).toContain(shards[1])
    expect([5011, 5013, 5001]).toContain(shards[2])
  })

  it('tem feitiços, itens iniciais, core e situacionais', () => {
    expect(build.spells).toHaveLength(2)
    expect(build.startItems.length).toBeGreaterThan(0)
    expect(build.coreItems.length).toBeGreaterThanOrEqual(2)
    expect(build.coreItems).not.toContain(build.boots)
    for (const id of build.situational) expect(build.coreItems).not.toContain(id)
    expect(build.winRate).toBeGreaterThan(1) // porcentagem, não fração
  })

  it('ordem de skills vai até o 18 com R no 6, 11 e 16', () => {
    expect(build.skillOrder).toHaveLength(18)
    expect(build.skillOrder[5]).toBe('R')
    expect(build.skillOrder[10]).toBe('R')
    expect(build.skillOrder[15]).toBe('R')
    for (const s of ['Q', 'W', 'E']) expect(build.skillOrder.filter((x) => x === s)).toHaveLength(5)
    expect(build.skillPriority).toHaveLength(3)
  })
})

describe('helpers', () => {
  it('orderShards reordena fragmentos invertidos', () => {
    expect(orderShards([5011, 5008, 5008])).toEqual([5008, 5008, 5011])
    expect(orderShards([5008, 5010, 5013])).toEqual([5008, 5010, 5013])
  })

  it('completeSkillOrder respeita a prioridade', () => {
    const order = completeSkillOrder(['Q', 'W', 'E'], ['W', 'Q', 'E'])
    expect(order).toHaveLength(18)
    expect(order.slice(3, 5)).toEqual(['W', 'W'])
  })

  it('rankRows ordena por elo e PDL e ignora quem tem poucos jogos', () => {
    const rows = rankRows([
      { tier: 'MASTER', lp: 900, games: 200, win_rate: 0.5 },
      { tier: 'CHALLENGER', lp: 1500, games: 80, win_rate: 0.5 },
      { tier: 'GRANDMASTER', lp: 1200, games: 5, win_rate: 0.9 },
    ])
    expect(rows.map((r) => r.tier)).toEqual(['CHALLENGER', 'MASTER'])
  })
})

describe('OtpBuilds', () => {
  it('busca o ranking, junta as regiões e anexa a build de cada player', async () => {
    const fetcher = deeplolFetcher()
    const otp = new OtpBuilds(join(tmpdir(), `otp-${Math.random()}`), fetcher)
    const players = await otp.topPlayers('268', 'MIDDLE', 'BR', 3)
    expect(players.length).toBeGreaterThan(0)
    expect(players.length).toBeLessThanOrEqual(3)
    expect(players[0].region).toBe('KR')
    expect(players[0].build?.runes).toBeTruthy()
    expect(players[0].iconId).toBe(7)
    expect(players[0].team).toBeNull()
    // Região do jogador (BR1) entra na busca.
    expect(fetcher.mock.calls.some(([u]) => String(u).includes('platform_id=BR1'))).toBe(true)
    expect(fetcher.mock.calls.some(([u]) => String(u).includes('lane=Middle'))).toBe(true)
  })

  it('sem a foto do player, a build aparece do mesmo jeito', async () => {
    const ok = deeplolFetcher()
    const otp = new OtpBuilds(join(tmpdir(), `otp-${Math.random()}`), async (u) => (u.includes('/summoner/') ? new Response('', { status: 500 }) : ok(u)))
    const players = await otp.topPlayers('268', 'MIDDLE', null, 2)
    expect(players[0].build).toBeTruthy()
    expect(players[0].iconId).toBeNull()
  })

  it('usa o cache em disco na segunda vez', async () => {
    const dir = join(tmpdir(), `otp-${Math.random()}`)
    const f1 = deeplolFetcher()
    await new OtpBuilds(dir, f1).topPlayers('268', 'MIDDLE', null, 2)
    const f2 = deeplolFetcher()
    await new OtpBuilds(dir, f2).topPlayers('268', 'MIDDLE', null, 2)
    expect(f2).not.toHaveBeenCalled()
  })
})

describe('BuildService', () => {
  const champs: ChampionSummary[] = [
    { id: 'Azir', key: '268', name: 'Azir', title: '', tags: ['Mage'], image: 'Azir.png', info: { attack: 6, defense: 3, magic: 8, difficulty: 9 } },
  ]

  function setup(settings: Partial<Settings> = {}) {
    const importer: BuildImporter & { calls: string[] } = {
      calls: [],
      connected: true,
      getRegion: async () => 'BR',
      importRunePage: async (name) => void importer.calls.push(`runes:${name}`),
      setSpells: async (a, b) => void importer.calls.push(`spells:${a},${b}`),
      writeItemSet: async (key) => void importer.calls.push(`itemset:${key}`),
    }
    const otp = new OtpBuilds(join(tmpdir(), `bs-${Math.random()}`), deeplolFetcher())
    const emitted: unknown[] = []
    const svc = new BuildService(otp, importer, () => champs, () => ({ ...DEFAULT_SETTINGS, ...settings }), (b) => emitted.push(b))
    return { svc, importer, emitted }
  }

  it('importa runas, feitiços e item set do player selecionado', async () => {
    const { svc, importer } = setup()
    await svc.load('268', 'MIDDLE')
    const r = await svc.importSelected()
    expect(r.ok).toBe(true)
    expect(r.applied).toEqual(['Runas', 'Feitiços', 'Item Set'])
    expect(importer.calls[0]).toBe('runes:DRAFT: Azir')
  })

  it('importa sozinho quando você trava o campeão (com a opção ligada)', async () => {
    const { svc, importer } = setup({ autoImportRunes: true, itemSetInShop: true })
    const state = {
      demo: false,
      myLane: 'MIDDLE',
      myChampionKey: '268',
      focus: null,
      allies: [{ cellId: 2, championKey: '268', hover: false, isMe: true }],
    } as unknown as DraftState
    svc.onDraft(state)
    await vi.waitFor(() => expect(importer.calls.some((c) => c.startsWith('itemset'))).toBe(true))
    expect(svc.lastLocked).toEqual({ championKey: '268', lane: 'MIDDLE' })
    // Não repete na mesma seleção.
    svc.onDraft(state)
    await new Promise((r) => setTimeout(r, 50))
    expect(importer.calls.filter((c) => c.startsWith('runes'))).toHaveLength(1)
  })

  it('não importa sem o cliente conectado', async () => {
    const { svc, importer } = setup()
    await svc.load('268', 'MIDDLE')
    importer.connected = false
    const r = await svc.importSelected()
    expect(r.ok).toBe(false)
  })

  it('itemSetBlocks monta Início, Core e Situacionais', () => {
    const b = { startItems: [1056, 2003], boots: 3020, coreItems: [6655, 4645], situational: [3157] } as OtpBuild
    expect(itemSetBlocks(b).map((x) => x.items)).toEqual([[1056, 2003], [3020, 6655, 4645], [3157]])
  })
})
