import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Lane, OtpPlayer, RunePage } from '../../../shared/types'
import { DEEPLOL_LANE, orderShards } from './otpBuilds'

/**
 * Partidas recentes dos Monos (DeepLoL), uma a uma: runas, feitiços e itens que o
 * player fez e contra quem jogou. É o que permite dizer o que eles fazem em cada matchup.
 *
 *   match/matches       -> ids das últimas partidas do player com o campeão (20 por página)
 *   match/match-cached  -> a partida inteira (~200 KB); só o resumo abaixo vai para o disco
 *
 * Uma partida terminada não muda: cada uma é baixada uma vez só.
 */

type Fetcher = (url: string) => Promise<Response>

export interface MonoGame {
  id: string
  at: number
  lane: Lane | null
  win: boolean
  /** Quem jogou contra, por rota. */
  enemies: Partial<Record<Lane, string>>
  runes: RunePage
  spells: [number, number]
  /** Itens comprados, na ordem, com o minuto. */
  buys: [number, number][]
  /** Skills na ordem (Q, W, E, R). */
  skills: string
}

const BASE = 'https://b2c-api-cdn.deeplol.gg/match'
const LIST_TTL_MS = 12 * 3_600_000
const MAX_AGE_MS = 60 * 86_400_000
const PAGE = 20
const MAX_GAMES = 40
const MAX_CONCURRENT = 6
/** Partidas de Summoner's Rift que valem: solo, flex e normal alternada. */
const QUEUES = new Set([420, 440, 400])
const SKILL = ['', 'Q', 'W', 'E', 'R']

const LANE_OF = Object.fromEntries(Object.entries(DEEPLOL_LANE).map(([lane, name]) => [name, lane as Lane]))
const PLATFORM: Record<string, string> = { KR: 'KR', RU: 'RU' }
/** O OtpPlayer guarda a região sem o número (BR, EUW); a API quer a plataforma (BR1). */
const platformOf = (region: string) => PLATFORM[region] ?? `${region}1`

interface RawPlayer {
  puu_id: string
  champion_id: number
  side: string
  position: string
  is_win: boolean
  spell_id_dict?: { spell_1: number; spell_2: number }
  rune_detail_dict?: Record<string, number>
  item_seq_list?: { minute: number; item_id: number; type: string }[]
  skill_seq_list?: { skill_id: number; type: string }[]
}

/** Resumo de uma partida do ponto de vista do player (null se não serve). */
export function parseMonoGame(raw: unknown, puuid: string, championKey: string): MonoGame | null {
  const m = raw as { match_basic_dict?: { match_id: string; queue_id: number; creation_timestamp: number; is_remake?: boolean }; participants_list?: RawPlayer[] } | null
  const info = m?.match_basic_dict
  const me = m?.participants_list?.find((p) => p.puu_id === puuid)
  if (!info || !me || info.is_remake || !QUEUES.has(info.queue_id) || String(me.champion_id) !== championKey) return null
  const r = me.rune_detail_dict
  const perks = [0, 1, 2, 3, 4, 5].map((i) => r?.[`perk_${i}`] ?? 0)
  const spells = me.spell_id_dict
  if (!r || perks.some((id) => !id) || !spells?.spell_1 || !spells.spell_2) return null
  const enemies: MonoGame['enemies'] = {}
  for (const p of m.participants_list!) {
    const lane = LANE_OF[p.position]
    if (p.side !== me.side && lane) enemies[lane] = String(p.champion_id)
  }
  return {
    id: info.match_id,
    at: Math.round(info.creation_timestamp * 1000),
    lane: LANE_OF[me.position] ?? null,
    win: Boolean(me.is_win),
    enemies,
    runes: {
      primaryStyleId: r.perk_primary_style,
      subStyleId: r.perk_sub_style,
      selectedPerkIds: [...perks, ...orderShards([r.stat_perk_0, r.stat_perk_1, r.stat_perk_2].filter(Boolean))],
    },
    spells: [spells.spell_1, spells.spell_2],
    buys: (me.item_seq_list ?? []).filter((i) => i.type === 'ITEM_PURCHASED').map((i) => [i.item_id, i.minute]),
    skills: (me.skill_seq_list ?? []).filter((s) => s.type === 'NORMAL').map((s) => SKILL[s.skill_id] ?? '').join(''),
  }
}

export class MonoGames {
  lastError: string | null = null
  private running = 0
  private queue: (() => void)[] = []
  private inflight = new Map<string, Promise<MonoGame[]>>()

  constructor(
    private readonly cacheDir: string,
    private readonly fetcher: Fetcher,
  ) {}

  /** Partidas recentes do player com o campeão. Guardadas em disco; só as novas são baixadas. */
  games(player: Pick<OtpPlayer, 'id' | 'region'>, championKey: string): Promise<MonoGame[]> {
    const key = `${player.id}:${championKey}`
    const hit = this.inflight.get(key)
    if (hit) return hit
    const p = this.load(player, championKey).finally(() => this.inflight.delete(key))
    this.inflight.set(key, p)
    return p
  }

  private async load(player: Pick<OtpPlayer, 'id' | 'region'>, championKey: string): Promise<MonoGame[]> {
    const file = join(this.cacheDir, `${player.id.slice(0, 32).replace(/[^\w-]/g, '_')}_${player.region}_${championKey}.json`)
    let old: { at: number; games: MonoGame[]; skip: string[] } = { at: 0, games: [], skip: [] }
    try {
      old = { ...old, ...(JSON.parse(await readFile(file, 'utf8')) as typeof old) }
    } catch {
      // primeira vez
    }
    if (Date.now() - old.at < LIST_TTL_MS) return old.games

    const platform = platformOf(player.region)
    const ids: string[] = []
    let listed = true
    for (let offset = 0; offset < MAX_GAMES; offset += PAGE) {
      const q = new URLSearchParams({
        puu_id: player.id, platform_id: platform, offset: String(offset), count: String(PAGE), queue_type: 'ALL',
        champion_id: championKey, only_list: '1', last_updated_at: String(Math.floor(Date.now() / 1000)),
      })
      const page = (await this.json(`${BASE}/matches?${q}`)) as { match_id_list?: { match_id: string; match_creation_time: number }[] } | null
      if (!page) listed = false
      const rows = page?.match_id_list ?? []
      ids.push(...rows.filter((x) => Date.now() - x.match_creation_time * 1000 < MAX_AGE_MS).map((x) => x.match_id))
      if (rows.length < PAGE) break
    }
    if (!ids.length) return old.games

    const known = new Map(old.games.map((g) => [g.id, g]))
    const skip = new Set(old.skip)
    let failed = false
    const games = await Promise.all(
      [...new Set(ids)].map(async (id) => {
        if (known.has(id)) return known.get(id)!
        if (skip.has(id)) return null
        const raw = await this.json(`${BASE}/match-cached?${new URLSearchParams({ match_id: id, platform_id: platform })}`)
        if (!raw) {
          failed = true
          return null
        }
        const g = parseMonoGame(raw, player.id, championKey)
        if (!g) skip.add(id)
        return g
      }),
    )
    const out = games.filter((g): g is MonoGame => g !== null)
    // Com falha no meio, guarda o que veio mas tenta o resto de novo na próxima vez.
    const at = listed && !failed ? Date.now() : 0
    await mkdir(this.cacheDir, { recursive: true }).catch(() => undefined)
    await writeFile(`${file}.tmp`, JSON.stringify({ at, games: out, skip: [...skip].filter((id) => ids.includes(id)) }), 'utf8')
      .then(() => rename(`${file}.tmp`, file))
      .catch(() => undefined)
    return out
  }

  private async json(url: string): Promise<unknown | null> {
    if (this.running >= MAX_CONCURRENT) await new Promise<void>((r) => this.queue.push(r))
    this.running++
    try {
      const res = await this.fetcher(url)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const out = await res.json()
      this.lastError = null
      return out
    } catch (e) {
      this.lastError = `DeepLoL: ${(e as Error).message}`
      return null
    } finally {
      this.running--
      this.queue.shift()?.()
    }
  }
}
