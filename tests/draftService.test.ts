import { readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type { ChampionSummary, DraftState, PoolEntry } from '../shared/types'
import { DraftService } from '../electron/services/draftService'
import { MatchupStats } from '../electron/services/providers/matchupStats'

const fx = (f: string) => JSON.parse(readFileSync(join(__dirname, 'fixtures', f), 'utf8'))
const C = (id: string, key: string, tags: string[]): ChampionSummary => ({
  id, key, name: id, title: '', tags, image: '', info: { attack: 5, defense: 5, magic: 5, difficulty: 5 },
})
const champions = [
  C('Azir', '268', ['Mage']), C('Yasuo', '157', ['Fighter']), C('Ornn', '516', ['Tank']), C('LeeSin', '64', ['Fighter']),
  C('Jinx', '222', ['Marksman']), C('Thresh', '412', ['Support']), C('Renekton', '58', ['Fighter']), C('Viego', '234', ['Assassin']),
]

function stats() {
  const fetcher = vi.fn(async (url: string) => {
    const q = new URL(url).searchParams
    if (q.get('ep') === 'list') return Response.json(fx(`list_${q.get('lane')}.json`))
    if (q.get('ep') === 'counter' && q.get('c') === 'azir' && q.get('vslane') === 'middle') return Response.json(fx('counter_azir_middle_middle.json'))
    if (q.get('ep') === 'build-team' && q.get('c') === 'azir') return Response.json(fx('team_azir_middle.json'))
    return Response.json({ status: 404 })
  })
  return { fetcher, stats: new MatchupStats(join(tmpdir(), `ds-${Math.random()}`), fetcher, () => 'emerald_plus', () => 24) }
}

const session = {
  localPlayerCellId: 2,
  myTeam: [
    { cellId: 0, championId: 516, assignedPosition: 'top' },
    { cellId: 1, championId: 64, assignedPosition: 'jungle' },
    { cellId: 2, championId: 0, championPickIntent: 268, assignedPosition: 'middle' },
    { cellId: 3, championId: 222, assignedPosition: 'bottom' },
    { cellId: 4, championId: 412, assignedPosition: 'utility' },
  ],
  theirTeam: [
    { cellId: 5, championId: 157, assignedPosition: '' },
    { cellId: 6, championId: 58, assignedPosition: '' },
    { cellId: 7, championId: 234, assignedPosition: '' },
    { cellId: 8, championId: 0, assignedPosition: '' },
    { cellId: 9, championId: 0, assignedPosition: '' },
  ],
  timer: { phase: 'BAN_PICK', adjustedTimeLeftInPhase: 30000 },
}

describe('DraftService', () => {
  it('monta o 5v5, infere rotas inimigas e recomenda a pool', async () => {
    const { stats: s } = stats()
    const pool: PoolEntry[] = [{ championKey: '268', tier: 1, lanes: ['MIDDLE'], tags: [], conditions: [], addedAt: 0 }]
    const states: (DraftState | null)[] = []
    const svc = new DraftService(s, () => champions, () => pool, (st) => states.push(st))
    svc.setSession(session)
    await vi.waitFor(() => expect(states.at(-1)?.loadingStats).toBe(false), { timeout: 3000 })
    const st = states.at(-1)!
    expect(st.myLane).toBe('MIDDLE')
    expect(st.enemies.find((e) => e.championKey === '157')).toMatchObject({ lane: 'MIDDLE', isLaneOpponent: true })
    expect(st.enemies.find((e) => e.championKey === '234')?.lane).toBe('JUNGLE')
    expect(st.pool[0]).toMatchObject({ championKey: '268', tier: 1 })
    expect(st.pool[0].breakdown.laneWr).toBeGreaterThan(53)
    expect(st.focus).toMatchObject({ allyKey: '268', enemyKey: '157', verdict: 'ALLY' })
    expect(st.meta.length).toBeGreaterThan(5)

    // Flex: marcar Renekton como laner muda o oponente e recalcula.
    svc.setEnemyLane(6, 'MIDDLE')
    await vi.waitFor(() => expect(states.at(-1)?.focus?.enemyKey).toBe('58'), { timeout: 3000 })
    expect(states.at(-1)!.enemies.find((e) => e.championKey === '58')?.laneFromOverride).toBe(true)
  })

  it('ignora ARAM e limpa o estado quando a seleção termina', async () => {
    const { stats: s } = stats()
    const states: (DraftState | null)[] = []
    const svc = new DraftService(s, () => champions, () => [], (st) => states.push(st))
    svc.setSession({ ...session, benchEnabled: true })
    expect(states.at(-1)).toBeNull()
    svc.setSession(session)
    await vi.waitFor(() => expect(states.at(-1)?.active).toBe(true), { timeout: 3000 })
    svc.setSession(null)
    expect(states.at(-1)).toBeNull()
  })
})
