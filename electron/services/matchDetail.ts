import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { MatchDetail } from '../../shared/types'
import type { LcuGameDetail } from './matchImport'

/**
 * Raio-X da partida: ouro por minuto e as suas mortes, do minuto a minuto que o
 * cliente do LoL guarda. Dos outros jogadores só entra o campeão, nunca o nome.
 */

export interface LcuTimeline {
  frames?: {
    timestamp?: number
    participantFrames?: Record<string, { participantId?: number; totalGold?: number }>
    events?: { type?: string; timestamp?: number; killerId?: number; victimId?: number; assistingParticipantIds?: number[] }[]
  }[]
}

export function buildMatchDetail(g: LcuGameDetail, tl: LcuTimeline | null, mine: { championKey: string; enemyKey: string | null; win: boolean | null }): MatchDetail | null {
  const parts = g.participants ?? []
  const idOf = (p: LcuGameDetail['participants'][number]) => p.participantId ?? parts.indexOf(p) + 1
  const me = parts.find((p) => String(p.championId) === mine.championKey && (mine.win === null || p.stats?.win === mine.win))
  if (!me) return null
  const enemy = mine.enemyKey ? parts.find((p) => String(p.championId) === mine.enemyKey && p.teamId !== me.teamId) : undefined
  const champ = new Map(parts.map((p) => [idOf(p), String(p.championId)]))
  const myId = idOf(me)
  const enemyId = enemy ? idOf(enemy) : null

  const gold: MatchDetail['gold'] = []
  const deaths: MatchDetail['deaths'] = []
  for (const f of tl?.frames ?? []) {
    const frames = Object.values(f.participantFrames ?? {})
    const at = (id: number | null) => (id === null ? undefined : frames.find((p) => p.participantId === id)?.totalGold)
    const mineGold = at(myId)
    if (typeof f.timestamp === 'number' && typeof mineGold === 'number') gold.push({ min: Math.round(f.timestamp / 60_000), me: mineGold, enemy: at(enemyId) ?? null })
    for (const e of f.events ?? []) {
      if (e.type !== 'CHAMPION_KILL' || e.victimId !== myId || typeof e.timestamp !== 'number') continue
      deaths.push({ t: Math.round(e.timestamp / 1000), killerKey: champ.get(e.killerId ?? 0) ?? null, helpers: e.assistingParticipantIds?.length ?? 0 })
    }
  }
  return { gameId: g.gameId, gold, deaths: deaths.sort((a, b) => a.t - b.t) }
}

/** Busca uma vez e guarda em disco: o cliente só tem as partidas recentes. */
export class MatchDetails {
  constructor(
    private readonly dir: string,
    private readonly detail: (gameId: number) => Promise<LcuGameDetail | null>,
    private readonly timeline: (gameId: number) => Promise<LcuTimeline | null>,
    private readonly log: (msg: string) => void = () => {},
  ) {}

  async get(gameId: number, mine: { championKey: string; enemyKey: string | null; win: boolean | null }): Promise<MatchDetail | null> {
    if (!Number.isSafeInteger(gameId) || gameId <= 0) return null
    const file = join(this.dir, `${gameId}.json`)
    try {
      return JSON.parse(await readFile(file, 'utf8')) as MatchDetail
    } catch {
      // ainda não foi lida
    }
    const fail = (what: string) => (e: Error) => {
      this.log(`raio-x ${gameId}: ${what}: ${e.message}`)
      return null
    }
    const [g, tl] = await Promise.all([this.detail(gameId).catch(fail('partida')), this.timeline(gameId).catch(fail('minuto a minuto'))])
    const out = g ? buildMatchDetail(g, tl, mine) : null
    // Só guarda completo: logo depois da partida o minuto a minuto pode ainda não existir.
    if (!out?.gold.length) return null
    await mkdir(this.dir, { recursive: true })
      .then(() => writeFile(file, JSON.stringify(out), 'utf8'))
      .catch(() => undefined)
    return out
  }
}
