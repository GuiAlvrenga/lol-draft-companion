import { maxRank } from '../../../shared/skills'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { Lane, OtpBuild, OtpPlayer, RunePage } from '../../../shared/types'

/**
 * Builds dos Top 1/2/3 Monos (OTPs) de cada campeão, vindas do DeepLoL
 * (b2c-api-cdn.deeplol.gg, JSON público usado pelo próprio site).
 *
 *   champion/mastery_rank  -> ranking dos especialistas do campeão por região e rota
 *   champion/master_build  -> runas, feitiços, itens e skills de um player
 *   summoner/summoner      -> ícone de perfil e time do player
 *
 * O OneTricks.gg (preferido na spec) bloqueia acesso automático (HTTP 429),
 * por isso a fonte é o DeepLoL. Tudo fica em cache em disco.
 */

type Fetcher = (url: string) => Promise<Response>

const BASE = 'https://b2c-api-cdn.deeplol.gg/champion'
const RANK_TTL_H = 12
const BUILD_TTL_H = 12
const PROFILE_TTL_H = 24 * 7
const PROFILE_WAIT_MS = 2500

export const DEEPLOL_LANE: Record<Lane, string> = {
  TOP: 'Top',
  JUNGLE: 'Jungle',
  MIDDLE: 'Middle',
  BOTTOM: 'Bot',
  UTILITY: 'Supporter',
}

/** Regiões consultadas. A do jogador (quando conhecida) entra primeiro. */
const DEFAULT_REGIONS = ['KR', 'EUW1', 'NA1', 'BR1']

const REGION_FROM_CLIENT: Record<string, string> = {
  BR: 'BR1', BR1: 'BR1', EUW: 'EUW1', EUW1: 'EUW1', EUNE: 'EUN1', EUN1: 'EUN1', NA: 'NA1', NA1: 'NA1', KR: 'KR',
  LAN: 'LA1', LA1: 'LA1', LAS: 'LA2', LA2: 'LA2', OCE: 'OC1', OC1: 'OC1', TR: 'TR1', TR1: 'TR1', RU: 'RU', JP: 'JP1', JP1: 'JP1',
}

const TIER_ORDER: Record<string, number> = { CHALLENGER: 0, GRANDMASTER: 1, MASTER: 2, DIAMOND: 3, EMERALD: 4, PLATINUM: 5, GOLD: 6 }

const SKILLS = ['', 'Q', 'W', 'E', 'R']

interface RankRow {
  rank: number
  platform_id: string
  tier: string
  lp: number
  riot_id_name: string
  riot_id_tag_line: string
  name?: string
  pro_streamer?: string
  games: number
  win_rate: number
  play_rate?: number
  kda?: number
  ds?: number
  puu_id: string
}

interface BuildDetail {
  rune_main: number
  core_item: number
  games: number
  win_rate: number
  rune?: { rune_main: number[]; rune_sub: number[]; rune_stat: number[] }
  spell?: { games: number; spell: number[] }[]
  start_item?: { games: number; start_item: number[] }[]
  boots?: { games: number; boots: number }[]
  skill_master_seq?: { games: number; skill: number[] }[]
  skill_build?: { games: number; skill: number[] }[]
  item_build_2?: { games: number; items: number[] }[]
  item_build_3?: { games: number; items: number[] }[]
  item_build_4?: { games: number; items: number[] }[]
  item_build_5?: { games: number; items: number[] }[]
}

export class OtpBuilds {
  lastError: string | null = null
  private memory = new Map<string, Promise<unknown>>()

  constructor(
    private readonly cacheDir: string,
    private readonly fetcher: Fetcher,
  ) {}

  /** Top players do campeão na rota, já com a build de cada um. */
  async topPlayers(championKey: string, lane: Lane | null, clientRegion: string | null, limit = 10): Promise<OtpPlayer[]> {
    const regions = [...new Set([REGION_FROM_CLIENT[clientRegion?.toUpperCase() ?? ''], ...DEFAULT_REGIONS].filter(Boolean))]
    const laneParam = lane ? DEEPLOL_LANE[lane] : 'All'
    const lists = await Promise.all(regions.map((r) => this.ranking(championKey, laneParam, r)))
    let rows = lists.flat()
    // Sem ninguém nessa rota (campeão fora da rota comum): tenta todas as rotas.
    if (rows.length === 0 && laneParam !== 'All') rows = (await Promise.all(regions.map((r) => this.ranking(championKey, 'All', r)))).flat()

    const picked = rankRows(rows).slice(0, limit)
    // A foto é só um enfeite: se demorar, a lista sai sem ela (e fica no cache para a próxima vez).
    const photo = (r: RankRow) => Promise.race([this.profile(r).catch(() => null), new Promise<null>((res) => setTimeout(() => res(null), PROFILE_WAIT_MS))])
    const [builds, profiles] = await Promise.all([
      Promise.all(picked.map((r) => this.build(r.puu_id, r.platform_id, championKey, laneParam))),
      Promise.all(picked.map(photo)),
    ])
    return picked.map((r, i) => ({
      id: r.puu_id,
      iconId: profiles[i]?.iconId ?? null,
      team: profiles[i]?.team ?? null,
      kda: typeof r.kda === 'number' ? r.kda : null,
      damageShare: typeof r.ds === 'number' ? r.ds : null,
      kind: playerKind(r.play_rate),
      playRate: typeof r.play_rate === 'number' ? r.play_rate : null,
      proStreamer: r.pro_streamer && r.pro_streamer !== '-' ? r.pro_streamer : null,
      vsComp: null,
      name: r.riot_id_name || 'Desconhecido',
      tag: r.riot_id_tag_line || '',
      alias: r.name && r.name !== '-' ? r.name : null,
      region: r.platform_id.replace(/\d+$/, ''),
      tier: r.tier,
      lp: r.lp,
      games: r.games,
      winRate: toPct(r.win_rate),
      rank: r.rank,
      build: builds[i]?.runes[0] ?? builds[i]?.main ?? null,
      runeOptions: builds[i]?.runes ?? [],
      variants: builds[i]?.variants ?? [],
    }))
  }

  private async ranking(championKey: string, lane: string, region: string): Promise<RankRow[]> {
    const url = `${BASE}/mastery_rank?platform_id=${region}&lane=${lane}&champion_id=${championKey}&cnt=10`
    const raw = (await this.cached(`rank_${championKey}_${lane}_${region}`, url, RANK_TTL_H)) as { data_list?: RankRow[] } | null
    return Array.isArray(raw?.data_list) ? raw.data_list.filter((r) => r.puu_id) : []
  }

  /** Ícone de perfil e time (se for pro) do player. */
  private async profile(r: RankRow): Promise<{ iconId: number | null; team: string | null } | null> {
    const q = `riot_id_name=${encodeURIComponent(r.riot_id_name)}&riot_id_tag_line=${encodeURIComponent(r.riot_id_tag_line)}&platform_id=${r.platform_id}`
    const raw = (await this.cached(`profile_${r.puu_id.slice(0, 32)}_${r.platform_id}`, `${BASE.replace('/champion', '')}/summoner/summoner?${q}`, PROFILE_TTL_H)) as {
      summoner_basic_info_dict?: { profile_id?: number; pro_streamer_info_dict?: { pro_team_al?: string } }
    } | null
    const i = raw?.summoner_basic_info_dict
    const team = i?.pro_streamer_info_dict?.pro_team_al
    return i ? { iconId: i.profile_id ?? null, team: team && team !== '-' ? team : null } : null
  }

  private async build(puuid: string, region: string, championKey: string, lane: string): Promise<{ main: OtpBuild | null; variants: OtpBuild[]; runes: OtpBuild[] } | null> {
    const url = `${BASE}/master_build?puu_id=${encodeURIComponent(puuid)}&platform_id=${region}`
    const raw = await this.cached(`build_${puuid.slice(0, 32)}_${region}`, url, BUILD_TTL_H)
    return raw ? { main: parseMasterBuild(raw, championKey, lane), variants: parseBuildVariants(raw, championKey, lane), runes: parseRuneOptions(raw, championKey, lane) } : null
  }

  private cached(name: string, url: string, ttlHours: number): Promise<unknown | null> {
    const hit = this.memory.get(name)
    if (hit) return hit
    const p = (async () => {
      const file = join(this.cacheDir, `${name.replace(/[^\w.-]/g, '_')}.json`)
      let stale: unknown = null
      try {
        const disk = JSON.parse(await readFile(file, 'utf8')) as { at: number; raw: unknown }
        if (Date.now() - disk.at < ttlHours * 3_600_000) return disk.raw
        stale = disk.raw
      } catch {
        // sem cache
      }
      try {
        const res = await this.fetcher(url)
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const raw = await res.json()
        await mkdir(dirname(file), { recursive: true })
        await writeFile(`${file}.tmp`, JSON.stringify({ at: Date.now(), raw }), 'utf8')
        await rename(`${file}.tmp`, file)
        this.lastError = null
        return raw
      } catch (e) {
        this.lastError = `DeepLoL: ${(e as Error).message}`
        this.memory.delete(name)
        return stale
      }
    })()
    this.memory.set(name, p)
    return p
  }
}

/** Mono: joga quase só esse campeão; Main: é o campeão principal; Especialista: joga bem, mas varia. */
export function playerKind(playRate: number | undefined): OtpPlayer['kind'] {
  if (typeof playRate !== 'number') return 'Especialista'
  if (playRate >= 0.6) return 'Mono'
  if (playRate >= 0.3) return 'Main'
  return 'Especialista'
}

/** O DeepLoL manda win rate como fração (0.54); a interface usa porcentagem. */
function toPct(v: number): number {
  return Math.round((v <= 1 ? v * 100 : v) * 10) / 10
}

/** Ordena por elo (Desafiante > GM > Mestre...) e PDL; desempate por jogos. */
export function rankRows<T extends { tier: string; lp: number; games: number; win_rate: number }>(rows: T[]): T[] {
  return [...rows]
    .filter((r) => r.games >= 20)
    .sort((a, b) => (TIER_ORDER[a.tier] ?? 9) - (TIER_ORDER[b.tier] ?? 9) || b.lp - a.lp || b.games - a.games)
}

/** Resumos por build (runa + primeiro item) do player na rota pedida. */
function buildDetails(raw: unknown, championKey: string, lane: string, strict: boolean): BuildDetail[] | null {
  const data = (raw as { data?: { champion_id: number; data_list: { version: string; lane: string; build_detail: BuildDetail[] }[] }[] })?.data
  if (!Array.isArray(data)) return null
  const champ = data.find((d) => String(d.champion_id) === championKey) ?? data[0]
  if (!champ) return null
  const entries = champ.data_list.filter((e) => e.version === 'All')
  const exact = entries.find((e) => e.lane === lane)
  if (strict && !exact) return null
  const entry = exact ?? entries.find((e) => e.lane === 'All') ?? champ.data_list[0]
  return entry?.build_detail?.length ? entry.build_detail : null
}

/** Cada build diferente que o player jogou na rota, com partidas e win rate próprios. */
export function parseBuildVariants(raw: unknown, championKey: string, lane: string): OtpBuild[] {
  return (buildDetails(raw, championKey, lane, true) ?? [])
    .filter((b) => !(b.rune_main === 0 && b.core_item === 0) && (b.item_build_3?.length ?? 0) > 0)
    .map(toBuild)
}

/**
 * Uma build por runa principal, da mais jogada para a menos. Runa e itens saem da mesma
 * build: o resumo do DeepLoL conta cada coisa à parte e pode juntar a runa de uma com os itens de outra.
 */
export function parseRuneOptions(raw: unknown, championKey: string, lane: string): OtpBuild[] {
  const groups = new Map<number, BuildDetail[]>()
  for (const b of buildDetails(raw, championKey, lane, true) ?? []) {
    if (b.rune_main && b.rune && b.games) groups.set(b.rune_main, [...(groups.get(b.rune_main) ?? []), b])
  }
  return [...groups.values()]
    .map((list) => {
      const games = list.reduce((a, b) => a + b.games, 0)
      const wins = list.reduce((a, b) => a + b.games * b.win_rate, 0)
      const built = list.map((b) => ({ n: b.games, full: Boolean(b.item_build_3?.length), b: toBuild(b) })).sort((a, b) => Number(b.full) - Number(a.full) || b.n - a.n)
      const best = built[0].b
      const others = built.flatMap((x) => [...x.b.coreItems, ...x.b.situational])
      const situational = [...new Set([...best.situational, ...others])].filter((id) => !best.coreItems.includes(id) && id !== best.boots).slice(0, 8)
      return { ...best, games, winRate: toPct(wins / games), situational }
    })
    .filter((b) => b.runes && b.coreItems.length > 0)
    .sort((a, b) => b.games - a.games)
}

/** Lê a resposta de master_build e escolhe a build do player na rota pedida. */
export function parseMasterBuild(raw: unknown, championKey: string, lane: string): OtpBuild | null {
  const details = buildDetails(raw, championKey, lane, false)
  if (!details) return null

  // O primeiro item com rune_main/core_item zerados é o resumo de todas as partidas.
  const summary = details.find((b) => b.rune_main === 0 && b.core_item === 0)
  const main = summary ?? [...details].sort((a, b) => b.games - a.games)[0]
  return toBuild(main)
}

function toBuild(main: BuildDetail): OtpBuild {
  const top = <T extends { games: number }>(list?: T[]) => (list ?? []).slice().sort((a, b) => b.games - a.games)[0]

  const runes = main.rune ? toRunePage(main.rune) : null
  const spellPair = top(main.spell)?.spell
  const boots = top(main.boots)?.boots ?? null
  const core3 = top(main.item_build_3)?.items ?? top(main.item_build_2)?.items ?? []
  const core = core3.filter((i) => i !== boots)

  // Situacionais: itens das builds de 4 e 5 itens (e alternativas) que não estão no core.
  const counts = new Map<number, number>()
  for (const key of ['item_build_2', 'item_build_3', 'item_build_4', 'item_build_5'] as const) {
    for (const b of main[key] ?? []) for (const id of b.items) if (!core.includes(id) && id !== boots) counts.set(id, (counts.get(id) ?? 0) + b.games)
  }
  const situational = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id).slice(0, 8)

  const master = top(main.skill_master_seq)?.skill ?? []
  const priority = master.map((s) => SKILLS[s]).filter(Boolean)
  const orders = [...(main.skill_build ?? [])].sort((a, b) => b.games - a.games).map((o) => o.skill.map((s) => SKILLS[s]).filter(Boolean))
  // As duas listas são contadas à parte: usa a ordem mais jogada que maximiza na mesma prioridade.
  const early = orders.find((o) => followsPriority(o, priority)) ?? (orders[0] ?? []).slice(0, 3)

  return {
    games: main.games,
    winRate: typeof main.win_rate === 'number' ? toPct(main.win_rate) : null,
    runes,
    spells: spellPair && spellPair.length >= 2 ? [spellPair[0], spellPair[1]] : null,
    startItems: top(main.start_item)?.start_item ?? [],
    boots,
    coreItems: core,
    situational,
    skillPriority: priority,
    skillOrder: completeSkillOrder(early, priority),
  }
}

/**
 * Fragmentos: o cliente espera [ataque, flex, defesa]. O DeepLoL às vezes manda em outra ordem,
 * então escolhe a permutação que encaixa cada fragmento na sua linha.
 */
const SHARD_ROWS = [new Set([5008, 5005, 5007]), new Set([5008, 5010, 5001]), new Set([5011, 5013, 5001])]

export function orderShards(stats: number[]): number[] {
  if (stats.length !== 3) return stats
  const perms = [
    [2, 1, 0], [0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1],
  ]
  for (const p of perms) {
    const cand = p.map((i) => stats[i])
    if (cand.every((v, row) => SHARD_ROWS[row].has(v))) return cand
  }
  return stats
}

function toRunePage(r: { rune_main: number[]; rune_sub: number[]; rune_stat: number[] }): RunePage | null {
  if (r.rune_main.length < 5 || r.rune_sub.length < 3) return null
  return {
    primaryStyleId: r.rune_main[0],
    subStyleId: r.rune_sub[0],
    selectedPerkIds: [...r.rune_main.slice(1, 5), ...r.rune_sub.slice(1, 3), ...orderShards(r.rune_stat)],
  }
}

function followsPriority(order: string[], priority: string[]): boolean {
  const count = (s: string) => order.filter((x) => x === s).length
  // Só a primeira é cobrada: a amostra para no nível 11, e quem maximiza a segunda depois pode ter pontos cedo na terceira.
  return priority.slice(1).every((s) => count(priority[0]) >= count(s))
}

/** Completa a ordem de skills até o nível 18 usando a prioridade de maximização. Sem dados, fica vazia (nada de ordem inventada). */
export function completeSkillOrder(early: string[], priority: string[]): string[] {
  if (!early.length && !priority.length) return []
  const order = early.slice(0, 18)
  const count = (s: string) => order.filter((x) => x === s).length
  const basics = [...new Set([...priority, 'Q', 'W', 'E'])]
  while (order.length < 18) {
    const level = order.length + 1
    if (count('R') < maxRank('R', level)) {
      order.push('R')
      continue
    }
    // Nos 3 primeiros níveis, um ponto em cada.
    const next = (level <= 3 ? basics.find((s) => count(s) === 0) : undefined) ?? basics.find((s) => count(s) < maxRank(s, level))
    if (!next) break
    order.push(next)
  }
  return order
}
