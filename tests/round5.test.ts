import { mkdtemp, mkdir, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { buildMatchDetail, MatchDetails } from '../electron/services/matchDetail'
import { toMatchRecord } from '../electron/services/matchImport'
import { normalize } from '../electron/services/localStore'
import { championChanges, itemChanges, previousPatch } from '../electron/services/patchChanges'
import { replayApiOn, ReplayService, withReplayApi } from '../electron/services/replay'
import { inhibitorTimers } from '../electron/services/threatEngine'
import { goalMet, goalProgress, suggestGoal } from '../shared/goal'
import { patchLabel } from '../shared/patch'
import { mergeMatches } from '../shared/personal'
import type { MatchRecord } from '../shared/types'

const DAY = 86_400_000
const rec = (o: Partial<MatchRecord> = {}): MatchRecord => ({
  at: 100 * DAY, championKey: '110', lane: 'BOTTOM', enemyKey: '119', win: true, kills: 5, deaths: 3, assists: 5, cs: 210, durationSec: 1800, mode: 'SR', buildLabel: null, ...o,
})
const part = (participantId: number, championId: number, teamId: number, stats = {}) => ({ participantId, championId, teamId, spell1Id: 4, spell2Id: 7, stats: { win: teamId === 100, kills: 2, deaths: 2, assists: 2, totalDamageDealtToChampions: 10_000, visionScore: 20, ...stats } })
const game = {
  gameId: 7, queueId: 420, gameCreation: 0, gameDuration: 1800,
  participants: [part(1, 110, 100, { kills: 6, assists: 2, totalDamageDealtToChampions: 30_000, visionScore: 15 }), part(2, 64, 100), part(6, 119, 200), part(7, 412, 200)],
}

describe('raio-x da partida', () => {
  const tl = {
    frames: [
      { timestamp: 0, participantFrames: { '1': { participantId: 1, totalGold: 500 }, '6': { participantId: 6, totalGold: 500 } }, events: [] },
      {
        timestamp: 60_021,
        participantFrames: { '1': { participantId: 1, totalGold: 800 }, '6': { participantId: 6, totalGold: 950 } },
        events: [
          { type: 'CHAMPION_KILL', timestamp: 45_500, killerId: 6, victimId: 1, assistingParticipantIds: [7] },
          { type: 'CHAMPION_KILL', timestamp: 50_000, killerId: 1, victimId: 6 },
          { type: 'CHAMPION_KILL', timestamp: 58_000, killerId: 0, victimId: 1 },
        ],
      },
    ],
  }
  const mine = { championKey: '110', enemyKey: '119', win: true }

  it('lê o ouro dos dois e só as suas mortes', () => {
    expect(buildMatchDetail(game, tl, mine)).toEqual({
      gameId: 7,
      gold: [{ min: 0, me: 500, enemy: 500 }, { min: 1, me: 800, enemy: 950 }],
      deaths: [{ t: 46, killerKey: '119', helpers: 1 }, { t: 58, killerKey: null, helpers: 0 }],
    })
  })

  it('sem minuto a minuto não guarda nada; completo, lê uma vez só', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'xray-'))
    const detail = vi.fn(async () => game)
    let ready = false
    const d = new MatchDetails(dir, detail, async () => {
      if (!ready) throw new Error('404')
      return tl
    })
    expect(await d.get(7, mine)).toBeNull()
    ready = true
    expect((await d.get(7, mine))?.deaths).toHaveLength(2)
    expect((await d.get(7, mine))?.deaths).toHaveLength(2)
    expect(detail).toHaveBeenCalledTimes(2)
  })

  it('dano, participação e visão entram na partida importada e passam para a do app', () => {
    const imp = toMatchRecord(game, { championId: 110, teamId: 100 }, {})!
    expect(imp).toMatchObject({ damage: 30_000, damageShare: 0.75, killShare: 1, vision: 15 })
    const own = rec({ at: imp.at + 60_000, deaths10: 1 })
    expect(mergeMatches([own], [imp])).toEqual([expect.objectContaining({ at: own.at, gameId: 7, deaths10: 1, damage: 30_000, vision: 15 })])
  })
})

describe('replay', () => {
  it('liga a Replay API sem mexer no resto do game.cfg', () => {
    const cfg = '[General]\r\nWidth=1920\r\n\r\n[HUD]\r\nEnableReplayApi=0\r\n'
    const out = withReplayApi(cfg)
    expect(out).toBe('[General]\r\nEnableReplayApi=1\r\nWidth=1920\r\n\r\n[HUD]\r\nEnableReplayApi=0\r\n')
    expect([replayApiOn(cfg), replayApiOn(out), withReplayApi(out) === out]).toEqual([false, true, true])
    expect(withReplayApi('[General]\nEnableReplayApi=0\nA=1')).toBe('[General]\nEnableReplayApi=1\nA=1')
    expect(replayApiOn(withReplayApi('[HUD]\nA=1'))).toBe(true)
  })

  async function setup(o: { states: string[]; cfg?: string; busy?: boolean }) {
    const dir = await mkdtemp(join(tmpdir(), 'lol-'))
    await mkdir(join(dir, 'Config'))
    await writeFile(join(dir, 'Config', 'game.cfg'), o.cfg ?? '[General]\nEnableReplayApi=1')
    const calls: string[] = []
    const seeks: unknown[] = []
    let open = false
    const svc = new ReplayService({
      request: async (m, p) => {
        calls.push(`${m} ${p.split('/').pop()}`)
        if (p.endsWith('/watch')) open = true
        return p.includes('metadata') ? { state: o.states.length > 1 ? o.states.shift() : o.states[0] } : undefined
      },
      api: { playback: async (b) => (open ? (b ? (seeks.push(b), {}) : { length: 1800, time: 0 }) : null) },
      installPath: () => dir,
      busy: () => o.busy ?? false,
      onStatus: () => {},
      wait: async () => {},
    })
    return { svc, calls, seeks, dir }
  }

  it('baixa, abre e pula para 20 s antes da morte; a segunda morte só pula', async () => {
    const { svc, calls, seeks } = await setup({ states: ['download', 'downloading', 'watch'] })
    expect((await svc.open(7, 300)).step).toBe('done')
    expect(calls.filter((c) => c.startsWith('POST'))).toEqual(['POST download', 'POST watch'])
    await svc.open(7, 10)
    expect(seeks).toEqual([{ time: 280, paused: false }, { time: 0, paused: false }])
    expect(calls.filter((c) => c === 'POST watch')).toHaveLength(1)
    expect((await svc.open(8, 100)).step).toBe('error')
  })

  it('nunca abre na fila ou em partida, nem replay de patch antigo', async () => {
    const a = await setup({ states: ['watch'], busy: true })
    expect((await a.svc.open(7, 300)).step).toBe('error')
    expect(a.calls).toEqual([])
    expect((await a.svc.enable()).ok).toBe(false)
    const b = await setup({ states: ['incompatible'] })
    expect((await b.svc.open(7, 300)).message).toContain('patch antigo')
    expect(b.calls).not.toContain('POST watch')
  })

  it('sem a opção ligada, abre e diz o minuto; ativar guarda uma cópia do arquivo', async () => {
    const { svc, seeks } = await setup({ states: ['watch'], cfg: '[General]\nA=1' })
    const s = await svc.open(7, 300)
    expect([s.step, s.message]).toEqual(['manual', 'Replay abrindo. Vá até 4:40 na barra de tempo.'])
    expect(seeks).toEqual([])
    const c = await setup({ states: ['watch'], cfg: '[General]\nA=1' })
    expect(await c.svc.enable()).toEqual({ ok: true, error: null })
    expect(await c.svc.isEnabled()).toBe(true)
    expect(await readFile(join(c.dir, 'Config', 'game.cfg.antes-do-draft-companion'), 'utf8')).toBe('[General]\nA=1')
  })
})

describe('meta da semana', () => {
  it('conta só as partidas da semana que têm o dado', () => {
    const g = { id: 'deaths10' as const, target: 1, since: 100 * DAY }
    const p = goalProgress(
      g,
      [rec({ at: 99 * DAY, deaths10: 0 }), rec({ at: 101 * DAY, deaths10: 1 }), rec({ at: 102 * DAY, deaths10: 3 }), rec({ at: 103 * DAY }), rec({ at: 104 * DAY, deaths10: 0, mode: 'ARAM' }), rec({ at: 108 * DAY, deaths10: 0 })],
      103.5 * DAY,
    )
    expect([p.games.length, p.met, p.daysLeft, p.over]).toEqual([2, 1, 4, false])
    expect(goalProgress(g, [], 107 * DAY).over).toBe(true)
  })
  it('CS arredonda como na tela e não vale para suporte', () => {
    expect(goalMet({ id: 'cs', target: 7 }, rec({ cs: 209 }))).toBe(true)
    expect(goalMet({ id: 'cs', target: 7 }, rec({ lane: 'UTILITY' }))).toBeNull()
  })
  it('sugere o foco mais repetido e guarda só metas válidas', () => {
    const list = Array.from({ length: 6 }, (_, i) => rec({ at: (100 - i) * DAY, deaths10: i < 3 ? 4 : 0 }))
    expect(suggestGoal(list, 7)).toEqual({ id: 'deaths10', target: 1 })
    expect(suggestGoal([], 7)).toBeNull()
    expect(normalize({ goal: { id: 'x', target: 1, since: 1 } as never }).goal).toBeNull()
    expect(normalize({ goal: { id: 'cs', target: 7, since: 5 } }).goal).toEqual({ id: 'cs', target: 7, since: 5 })
  })
})

describe('mudanças do patch', () => {
  it('acha o patch anterior e o nome da Riot', () => {
    expect(previousPatch(['16.24.2', '16.24.1', '16.23.1', '16.22.1'], '16.24.2')).toBe('16.23.1')
    expect(patchLabel('16.24.1')).toBe('26.24')
  })
  it('campeão: diz se melhorou e ignora números que sumiram do arquivo', () => {
    const c = (stats: Record<string, number>, cooldown: number[], effect: (number[] | null)[]) => ({ name: 'X', image: { full: '' }, stats, spells: [{ name: 'Tiro', cooldown, effect }] })
    const out = championChanges(c({ mp: 480, armor: 30 }, [10, 9, 8], [null, [40, 55], [5, 5]]), c({ mp: 420, armor: 30 }, [9, 8, 7], [null, [35, 50], [0, 0]]))
    expect(out).toEqual([
      { label: 'Mana', before: '480', after: '420', tone: 'nerf' },
      { label: 'Q: tempo de recarga', before: '10/9/8', after: '9/8/7', tone: 'buff' },
      { label: 'Q: valor da habilidade', before: '40/55', after: '35/50', tone: 'neutral' },
    ])
  })
  it('item: preço e números do texto, sem ligar para mudança de redação', () => {
    const i = (total: number, description: string) => ({ name: 'I', image: { full: '' }, gold: { total }, description })
    expect(itemChanges(i(3000, '<b>40</b> de Dano<br>Causa 15 de dano<br>Texto'), i(2900, '<b>45</b> de Dano<br>Causa 15 de dano<br>Outro texto'))).toEqual([
      { label: 'Preço', before: '3.000', after: '2.900', tone: 'buff' },
      { label: 'Efeito', before: '40 de Dano', after: '45 de Dano', tone: 'neutral' },
    ])
  })
})

describe('volta do inibidor', () => {
  const me = { team: 'ORDER' } as never
  const data = (gameTime: number, Events: object[]) => ({ gameData: { gameTime }, events: { Events } }) as never
  it('conta 5 min, diz de quem é e some quando volta', () => {
    const ev = [
      { EventName: 'InhibKilled', EventTime: 1500, InhibKilled: 'Barracks_T2_R1' },
      { EventName: 'InhibKilled', EventTime: 1550, InhibKilled: 'Barracks_TOrder_X' },
    ]
    expect(inhibitorTimers(data(1600, ev), me).map((x) => [x.label, x.spawnAt])).toEqual([['Inibidor inimigo (bot)', 1800], ['Seu inibidor', 1850]])
    expect(inhibitorTimers(data(1801, ev), me)).toHaveLength(1)
    expect(inhibitorTimers(data(1600, [...ev, { EventName: 'InhibRespawned', EventTime: 1590, InhibRespawned: 'Barracks_T2_R1' }]), me)).toHaveLength(1)
  })
})
