import type { ChampionSummary, Lane, SituationalPick, StaticData, ThreatInfo, ThreatProfile } from '../../shared/types'
import { traitsFor } from './championTraits'

/**
 * Radar de Ameaças e situacionais ao vivo, a partir da Live Client Data API.
 *
 * O ouro de cada jogador não é exposto pela API (só o seu), então o ouro é
 * estimado: valor dos itens no inventário + uma parcela pelo nível e pelo CS
 * (dinheiro que ainda não virou item). A diferença é contra a média da partida.
 */

export interface LivePlayer {
  championName: string
  rawChampionName: string
  riotId?: string
  riotIdGameName?: string
  summonerName?: string
  team: 'ORDER' | 'CHAOS' | string
  position: string
  level: number
  items: { itemID: number; count?: number }[]
  scores: { kills: number; deaths: number; assists: number; creepScore: number }
}

export interface LiveGameData {
  activePlayer?: {
    riotId?: string
    riotIdGameName?: string
    summonerName?: string
    level?: number
    currentGold?: number
    abilities?: Record<string, { abilityLevel?: number }>
  }
  allPlayers?: LivePlayer[]
  gameData?: { gameTime?: number; gameMode?: string; mapNumber?: number }
}

const POSITION: Record<string, Lane> = { TOP: 'TOP', JUNGLE: 'JUNGLE', MIDDLE: 'MIDDLE', BOTTOM: 'BOTTOM', UTILITY: 'UTILITY' }

export function laneOf(p: LivePlayer): Lane | null {
  return POSITION[p.position?.toUpperCase()] ?? null
}

/** "game_character_displayname_MonkeyKing" -> "MonkeyKing" (id do Data Dragon). */
export function championIdFromRaw(raw: string): string {
  return raw.replace(/^game_character_displayname_/, '')
}

export function findChampion(p: LivePlayer, champs: ChampionSummary[]): ChampionSummary | null {
  const id = championIdFromRaw(p.rawChampionName ?? '')
  return champs.find((c) => c.id === id) ?? champs.find((c) => c.name === p.championName) ?? null
}

const norm = (v?: string) => (v ?? '').toLowerCase().replace(/\s+/g, '')

export function isMe(p: LivePlayer, data: LiveGameData): boolean {
  const a = data.activePlayer
  if (!a) return false
  // O jogo já mudou o formato algumas vezes (summonerName, riotId "Nome#TAG", riotIdGameName).
  const mine = [a.riotId, a.summonerName, a.riotIdGameName, a.riotId?.split('#')[0], a.summonerName?.split('#')[0]].map(norm).filter(Boolean)
  const theirs = [p.riotId, p.summonerName, p.riotIdGameName, p.riotId?.split('#')[0], p.summonerName?.split('#')[0]].map(norm).filter(Boolean)
  if (a.riotId && p.riotId) return norm(a.riotId) === norm(p.riotId)
  return mine.some((m) => theirs.includes(m))
}

/** Acha o seu jogador; se o nome não bater, usa o campeão que você travou na Seleção. */
export function findMe(data: LiveGameData, champs: ChampionSummary[], lockedKey: string | null): LivePlayer | null {
  const players = data.allPlayers ?? []
  const byName = players.find((p) => isMe(p, data))
  if (byName) return byName
  if (lockedKey) {
    const matches = players.filter((p) => findChampion(p, champs)?.key === lockedKey)
    if (matches.length === 1) return matches[0]
  }
  return null
}

/** Item "fechado": custa 2000+ de ouro ou é bota completa (não componente). */
export function isCompletedItem(id: number, sd: StaticData): boolean {
  const it = sd.items[String(id)]
  if (!it) return false
  if (it.tags.includes('Boots')) return it.gold >= 900
  return it.gold >= 2000
}

export function estimateGold(p: LivePlayer, sd: StaticData): number {
  const items = p.items.reduce((sum, i) => sum + (sd.items[String(i.itemID)]?.gold ?? 0) * (i.count ?? 1), 0)
  // Ouro "no bolso" e consumíveis: uma parcela pequena por nível e por CS.
  return items + p.level * 60 + p.scores.creepScore * 4
}

export function profileOf(champ: ChampionSummary | null, items: number[], sd: StaticData): ThreatProfile {
  const tags = items.flatMap((i) => sd.items[String(i)]?.tags ?? [])
  const count = (t: string) => tags.filter((x) => x === t).length
  const traits = champ ? traitsFor(champ) : null
  const healItems = count('LifeSteal') + count('SpellVamp')
  // Assassinos com cura (ex.: Viego) pesam mais pelo burst do que pela cura.
  const healer = traits?.flags.includes('heal') && !champ?.tags.includes('Assassin')
  if ((healer || healItems >= 2) && (traits?.front ?? 0) < 3) return 'Cura Alta'
  const tanky = (traits?.front ?? 0) >= 3 || count('Health') + count('Armor') + count('SpellBlock') >= 4
  if (tanky) return count('SpellBlock') > count('Armor') ? 'Tanque/MR' : 'Tanque/Armadura'
  if (count('CriticalStrike') >= 1) return 'DPS/Crítico'
  if ((traits?.front ?? 0) === 2) return 'Bruiser'
  const ap = traits?.dmg === 'AP' || count('SpellDamage') > count('Damage')
  return ap ? 'AP Burst' : 'AD Burst'
}

export function buildThreats(data: LiveGameData, champs: ChampionSummary[], sd: StaticData, lockedKey: string | null = null): ThreatInfo[] {
  const players = data.allPlayers ?? []
  const me = findMe(data, champs, lockedKey)
  if (!me) return []
  const golds = players.map((p) => estimateGold(p, sd))
  const avg = golds.reduce((a, b) => a + b, 0) / Math.max(1, golds.length)

  return players
    .map((p, i) => ({ p, gold: golds[i] }))
    .filter(({ p }) => p.team !== me.team)
    .map(({ p, gold }) => {
      const champ = findChampion(p, champs)
      const items = p.items.map((i) => i.itemID).filter((id) => isCompletedItem(id, sd))
      return {
        championKey: champ?.key ?? '',
        name: champ?.name ?? p.championName,
        lane: laneOf(p),
        kills: p.scores.kills,
        deaths: p.scores.deaths,
        assists: p.scores.assists,
        level: p.level,
        goldDiff: Math.round(gold - avg),
        profile: profileOf(champ, p.items.map((i) => i.itemID), sd),
        items,
      }
    })
    .sort((a, b) => threatScore(b) - threatScore(a))
}

function threatScore(t: ThreatInfo): number {
  return t.goldDiff + (t.kills * 2 + t.assists - t.deaths * 1.5) * 120 + t.level * 40
}

// ---------------------------------------------------------------------------
// Situacionais

type Need = 'armor' | 'mr' | 'antiheal' | 'armorpen' | 'magicpen'

/** Itens de referência quando os Monos não usam nada daquele tipo. */
const FALLBACK: Record<'AD' | 'AP' | 'TANK', Partial<Record<Need, number[]>>> = {
  AP: { armor: [3157], mr: [3102], antiheal: [3165], magicpen: [3135], armorpen: [3135] },
  AD: { armor: [6333, 3026], mr: [3156], antiheal: [3033, 6609], armorpen: [3036, 6694], magicpen: [3036] },
  TANK: { armor: [3143, 3075, 3110], mr: [4401, 3065], antiheal: [3075], armorpen: [], magicpen: [] },
}

const NEED_TAG: Record<Need, (tags: string[]) => boolean> = {
  armor: (t) => t.includes('Armor'),
  mr: (t) => t.includes('SpellBlock'),
  antiheal: (t) => t.includes('AntiHeal'),
  armorpen: (t) => t.includes('ArmorPenetration'),
  magicpen: (t) => t.includes('MagicPenetration'),
}

function needFor(t: ThreatInfo): Need {
  switch (t.profile) {
    case 'AD Burst':
    case 'DPS/Crítico':
    case 'Bruiser':
      return 'armor'
    case 'AP Burst':
      return 'mr'
    case 'Cura Alta':
      return 'antiheal'
    case 'Tanque/Armadura':
      return 'armorpen'
    case 'Tanque/MR':
      return 'magicpen'
  }
}

function reasonFor(need: Need, t: ThreatInfo, top: boolean): string {
  const kda = `${t.kills}/${t.deaths}/${t.assists}`
  if (top && t.goldDiff > 500) return `Prioridade vs ${t.name} ${t.kills}/${t.deaths}`
  switch (need) {
    case 'armor':
      return `Vs ${t.profile === 'DPS/Crítico' ? 'crítico' : 'dano físico'} ${t.name}`
    case 'mr':
      return `Vs burst ${t.name}`
    case 'antiheal':
      return `Anti-cura vs ${t.name}`
    case 'armorpen':
      return `Vs armadura ${t.name}`
    case 'magicpen':
      return `Vs MR ${t.name}`
  }
  return kda
}

/**
 * Escolhe 2 a 3 situacionais. Preferência: itens que os Monos realmente usam
 * (lista situacional da build); se nenhum serve para a ameaça, usa o de referência.
 */
export function recommendSituational(
  threats: ThreatInfo[],
  myChamp: ChampionSummary | null,
  buildSituational: number[],
  owned: number[],
  sd: StaticData,
  limit = 3,
): SituationalPick[] {
  const traits = myChamp ? traitsFor(myChamp) : null
  const cls: 'AD' | 'AP' | 'TANK' = traits && traits.front >= 3 ? 'TANK' : traits?.dmg === 'AP' ? 'AP' : 'AD'
  const ownedSet = new Set(owned)
  const picks: SituationalPick[] = []
  const used = new Set<number>()
  const needsDone = new Set<Need>()

  threats.slice(0, 4).forEach((t, idx) => {
    if (picks.length >= limit) return
    const need = needFor(t)
    if (needsDone.has(need)) return
    const fromOtp = buildSituational.find((id) => !used.has(id) && NEED_TAG[need](sd.items[String(id)]?.tags ?? []))
    const fallback = (FALLBACK[cls][need] ?? []).find((id) => !used.has(id) && sd.items[String(id)])
    const item = fromOtp ?? fallback
    if (!item) return
    needsDone.add(need)
    used.add(item)
    if (ownedSet.has(item)) return
    picks.push({ itemId: item, reason: reasonFor(need, t, idx === 0) })
  })

  // Completa com os situacionais mais usados pelos Monos.
  for (const id of buildSituational) {
    if (picks.length >= Math.min(limit, 2)) break
    if (used.has(id) || ownedSet.has(id) || !isCompletedItem(id, sd)) continue
    used.add(id)
    picks.push({ itemId: id, reason: 'Mais usado pelos Monos' })
  }
  return picks
}

/** Linha do Power Spike: seu próximo pico vs o momento do oponente de lane. */
export function powerSpikeLine(
  myCompleted: number,
  myLevel: number,
  enemy: { name: string; level: number; completed: number } | null,
): string {
  const mine = myLevel < 6 ? 'Nvl 6' : `${myCompleted + 1} ${myCompleted + 1 === 1 ? 'item' : 'itens'}`
  const opp = enemy ? ` • ${enemy.name}: Nvl ${enemy.level} / ${enemy.completed ? `${enemy.completed}º item` : 'sem item'}` : ''
  return `Seu spike: ${mine}${opp}`
}
