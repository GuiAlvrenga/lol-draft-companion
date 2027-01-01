import type { ChampionSummary, DuoSide, Lane, LaneSide, ObjectiveCount, OverlayState, SituationalPick, StaticData, ThreatInfo, ThreatProfile } from '../../shared/types'
import { traitsFor } from './championTraits'
import { itemShopping, type Buyer } from './shopping'

/**
 * Radar de Ameaças e situacionais ao vivo, a partir da Live Client Data API.
 *
 * O ouro de cada jogador não é exposto pela API (só o seu), então o ouro é
 * estimado: valor dos itens no inventário + uma parcela pelo nível e pelo CS
 * (dinheiro que ainda não virou item). A diferença é contra a média da partida.
 */

export interface LivePlayer {
  isDead?: boolean
  respawnTimer?: number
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
    abilities?: Record<string, { abilityLevel?: number; id?: string; displayName?: string; rawDisplayName?: string }>
    championStats?: { attackDamage?: number; abilityPower?: number; attackSpeed?: number; critChance?: number; abilityHaste?: number; maxHealth?: number }
  }
  allPlayers?: LivePlayer[]
  events?: { Events?: LiveEvent[] }
  gameData?: { gameTime?: number; gameMode?: string; mapNumber?: number }
}

export interface LiveEvent {
  EventID: number
  EventName: string
  EventTime: number
  KillerName?: string
  DragonType?: string
  TurretKilled?: string
  InhibKilled?: string
  InhibRespawned?: string
  Result?: string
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
        heals: champ ? traitsFor(champ).flags.includes('heal') : false,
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

function buyerClass(champ: ChampionSummary | null): 'AD' | 'AP' | 'TANK' {
  const traits = champ ? traitsFor(champ) : null
  return traits && traits.front >= 3 ? 'TANK' : traits?.dmg === 'AP' ? 'AP' : 'AD'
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
  const cls = buyerClass(myChamp)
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

/**
 * O item que responde a cada inimigo do radar. Se a build já tem um desse tipo, é ele;
 * senão, a mesma escolha de recommendSituational. Inimigos do mesmo tipo dividem o item.
 */
export function answerThreats(
  threats: ThreatInfo[],
  myChamp: ChampionSummary | null,
  build: { coreItems: number[]; situational: number[] } | null,
  owned: number[],
  sd: StaticData,
): ThreatInfo[] {
  const cls = buyerClass(myChamp)
  const fits = (need: Need) => (id: number) => isCompletedItem(id, sd) && NEED_TAG[need](sd.items[String(id)]?.tags ?? [])
  return threats.map((t) => {
    const need = needFor(t)
    const have = owned.find(fits(need))
    if (have) return { ...t, answer: { itemId: have, have: 'owned' } }
    const core = build?.coreItems.find(fits(need))
    if (core) return { ...t, answer: { itemId: core, have: 'build' } }
    const item = build?.situational.find(fits(need)) ?? (FALLBACK[cls][need] ?? []).find((id) => sd.items[String(id)])
    return item ? { ...t, answer: { itemId: item, have: null } } : t
  })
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

// ---------------------------------------------------------------------------
// Extras do overlay

export function laneSide(p: LivePlayer, champs: ChampionSummary[], sd: StaticData): LaneSide {
  return {
    championKey: findChampion(p, champs)?.key ?? '',
    level: p.level,
    cs: p.scores.creepScore,
    kills: p.scores.kills,
    deaths: p.scores.deaths,
    assists: p.scores.assists,
    itemGold: itemGold(p, sd),
  }
}

/**
 * ADC do time inimigo: quem está na rota de baixo; sem rota informada,
 * o atirador inimigo que não é suporte.
 */
export function enemyCarry(data: LiveGameData, me: LivePlayer, champs: ChampionSummary[]): LivePlayer | null {
  const enemies = (data.allPlayers ?? []).filter((p) => p.team !== me.team)
  return (
    enemies.find((p) => laneOf(p) === 'BOTTOM') ??
    enemies.find((p) => laneOf(p) !== 'UTILITY' && findChampion(p, champs)?.tags.includes('Marksman')) ??
    null
  )
}

/** Suporte do time inimigo: rota de suporte; sem rota, o campeão de suporte que não é o ADC. */
export function enemySupport(data: LiveGameData, me: LivePlayer, champs: ChampionSummary[], adc: LivePlayer | null): LivePlayer | null {
  const enemies = (data.allPlayers ?? []).filter((p) => p.team !== me.team && p !== adc)
  return enemies.find((p) => laneOf(p) === 'UTILITY') ?? enemies.find((p) => !laneOf(p) && findChampion(p, champs)?.tags.includes('Support')) ?? null
}

/** Bot 2v2 ao vivo: a sua dupla contra a dupla inimiga (só quando você é ADC ou suporte). */
export function botDuo(
  data: LiveGameData,
  me: LivePlayer,
  myLane: Lane | null,
  champs: ChampionSummary[],
  sd: StaticData,
): { ally: DuoSide; enemy: DuoSide } | null {
  if (myLane !== 'BOTTOM' && myLane !== 'UTILITY') return null
  const players = data.allPlayers ?? []
  const otherLane: Lane = myLane === 'BOTTOM' ? 'UTILITY' : 'BOTTOM'
  const partner = players.find((p) => p !== me && p.team === me.team && laneOf(p) === otherLane) ?? null
  const eAdc = enemyCarry(data, me, champs)
  const eSup = enemySupport(data, me, champs, eAdc)
  const side = (adc: LivePlayer | null, sup: LivePlayer | null): DuoSide => {
    const ps = [adc, sup].filter((p): p is LivePlayer => Boolean(p))
    return {
      adc: adc ? laneSide(adc, champs, sd) : null,
      sup: sup ? laneSide(sup, champs, sd) : null,
      itemGold: ps.reduce((a, p) => a + itemGold(p, sd), 0),
      kills: ps.reduce((a, p) => a + p.scores.kills, 0),
      deaths: ps.reduce((a, p) => a + p.scores.deaths, 0),
      assists: ps.reduce((a, p) => a + p.scores.assists, 0),
    }
  }
  const ally = myLane === 'BOTTOM' ? side(me, partner) : side(partner, me)
  if (!eAdc && !eSup) return null
  return { ally, enemy: side(eAdc, eSup) }
}

export function itemGold(p: LivePlayer, sd: StaticData): number {
  return p.items.reduce((sum, i) => sum + (sd.items[String(i.itemID)]?.gold ?? 0) * (i.count ?? 1), 0)
}

/** Ouro em itens por time e por rota. */
export function teamGold(data: LiveGameData, me: LivePlayer, sd: StaticData): NonNullable<OverlayState['teamGold']> {
  const players = data.allPlayers ?? []
  const sum = (team: boolean) => players.filter((p) => (p.team === me.team) === team).reduce((a, p) => a + itemGold(p, sd), 0)
  const lanes = (['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'] as Lane[]).map((lane) => {
    const a = players.find((p) => p.team === me.team && laneOf(p) === lane)
    const e = players.find((p) => p.team !== me.team && laneOf(p) === lane)
    return { lane, ally: a ? itemGold(a, sd) : 0, enemy: e ? itemGold(e, sd) : 0 }
  })
  return { ally: sum(true), enemy: sum(false), lanes: lanes.filter((l) => l.ally || l.enemy) }
}

/** Quem do time inimigo já tem itens de armadura/RM fechados. */
export function enemyResists(data: LiveGameData, me: LivePlayer, champs: ChampionSummary[], sd: StaticData): NonNullable<OverlayState['resists']> {
  const armor: { name: string; count: number }[] = []
  const mr: { name: string; count: number }[] = []
  for (const p of (data.allPlayers ?? []).filter((x) => x.team !== me.team)) {
    const done = p.items.map((i) => i.itemID).filter((id) => isCompletedItem(id, sd))
    const name = findChampion(p, champs)?.name ?? p.championName
    const a = done.filter((id) => sd.items[String(id)]?.tags.includes('Armor')).length
    const m = done.filter((id) => sd.items[String(id)]?.tags.includes('SpellBlock')).length
    if (a) armor.push({ name, count: a })
    if (m) mr.push({ name, count: m })
  }
  armor.sort((x, y) => y.count - x.count)
  mr.sort((x, y) => y.count - x.count)
  const heavy = (l: { count: number }[]) => l.filter((x) => x.count >= 2).length
  const tip = heavy(armor) >= 2 ? 'Hora de penetração de armadura' : heavy(mr) >= 2 ? 'Hora de penetração mágica' : null
  return { armor, mr, tip }
}

/** Objetivos por time, a partir dos eventos da partida. */
export function objectives(data: LiveGameData, me: LivePlayer): NonNullable<OverlayState['objectives']> {
  const empty = (): ObjectiveCount => ({ dragons: [], barons: 0, heralds: 0, grubs: 0, towers: 0, inhibs: 0 })
  const ally = empty()
  const enemy = empty()
  const players = data.allPlayers ?? []
  const teamOfName = (name?: string): string | null => {
    if (!name) return null
    const n = norm(name)
    const p = players.find((x) => [x.riotIdGameName, x.summonerName, x.riotId, x.riotId?.split('#')[0]].some((v) => norm(v) === n))
    return p?.team ?? null
  }
  // Torre "Turret_T1_..." é do time azul (ORDER); quem derrubou é o outro time.
  for (const ev of data.events?.Events ?? []) {
    let team: string | null = null
    if (ev.EventName === 'TurretKilled' || ev.EventName === 'InhibKilled') {
      const owner = ownerTeam(ev.TurretKilled ?? ev.InhibKilled)
      team = owner ? (owner === 'ORDER' ? 'CHAOS' : 'ORDER') : null
    } else team = teamOfName(ev.KillerName)
    if (!team) continue
    const side = team === me.team ? ally : enemy
    switch (ev.EventName) {
      case 'DragonKill':
        side.dragons.push(ev.DragonType ?? '?')
        break
      case 'BaronKill':
        side.barons++
        break
      case 'HeraldKill':
        side.heralds++
        break
      case 'HordeKill':
        side.grubs++
        break
      case 'TurretKilled':
        side.towers++
        break
      case 'InhibKilled':
        side.inhibs++
        break
    }
  }
  return { ally, enemy }
}

/**
 * Próximos objetivos (regras do patch 26): dragão aos 5:00 e 5 min depois de cada abate;
 * Ancião 6 min depois da alma (4º dragão de um time) e de cada Ancião; Vastilarvas aos 8:00
 * (somem 14:45); Arauto aos 15:00 (some 19:45); Barão aos 20:00 e 6 min depois de cada abate.
 * Mesmo que o placar do jogo mostra; nada de tempo escondido.
 */
export const OBJECTIVE_RULES = {
  dragonFirst: 300,
  dragonRespawn: 300,
  elderRespawn: 360,
  grubsSpawn: 480,
  grubsDespawn: 885,
  heraldSpawn: 900,
  heraldDespawn: 1185,
  baronSpawn: 1200,
  baronRespawn: 360,
  inhibRespawn: 300,
}

/** Dono de uma torre ou inibidor ("Barracks_T1_R1" ou, em patches novos, "..._TOrder_..."). */
function ownerTeam(id?: string): 'ORDER' | 'CHAOS' | null {
  return /_T(1|Order)_/i.test(id ?? '') ? 'ORDER' : /_T(2|Chaos)_/i.test(id ?? '') ? 'CHAOS' : null
}

/** Inibidores no chão: quando cada um volta. O placar do próprio jogo mostra o mesmo tempo. */
export function inhibitorTimers(data: LiveGameData, me: LivePlayer): NonNullable<OverlayState['upcoming']> {
  const t = data.gameData?.gameTime ?? 0
  const down = new Map<string, number>()
  for (const e of data.events?.Events ?? []) {
    if (e.EventName === 'InhibKilled' && e.InhibKilled) down.set(e.InhibKilled, e.EventTime)
    else if (e.EventName === 'InhibRespawned' && e.InhibRespawned) down.delete(e.InhibRespawned)
  }
  return [...down]
    .map(([id, at]) => {
      const owner = ownerTeam(id)
      const lane = { L: 'top', C: 'mid', R: 'bot' }[/_([LCR])\d/.exec(id)?.[1] ?? '']
      const whose = owner ? (owner === me.team ? 'Seu inibidor' : 'Inibidor inimigo') : 'Inibidor'
      return { id: `inhib-${id}` as const, label: lane ? `${whose} (${lane})` : whose, spawnAt: Math.round(at + OBJECTIVE_RULES.inhibRespawn) }
    })
    .filter((x) => x.spawnAt > t)
}

export function upcomingObjectives(data: LiveGameData, me: LivePlayer): NonNullable<OverlayState['upcoming']> {
  const R = OBJECTIVE_RULES
  const t = data.gameData?.gameTime ?? 0
  const events = data.events?.Events ?? []
  const out: NonNullable<OverlayState['upcoming']> = []

  const drakes = events.filter((e) => e.EventName === 'DragonKill' && e.DragonType !== 'Elder')
  const elders = events.filter((e) => e.EventName === 'DragonKill' && e.DragonType === 'Elder')
  const sides = objectives(data, me)
  const soul = [sides.ally, sides.enemy].some((s) => s.dragons.filter((d) => d !== 'Elder').length >= 4)
  if (soul) {
    const last = elders.at(-1)?.EventTime ?? drakes.at(-1)?.EventTime ?? t
    out.push({ id: 'elder', label: 'Dragão Ancião', spawnAt: Math.round(last + R.elderRespawn) })
  } else {
    const last = drakes.at(-1)?.EventTime
    out.push({ id: 'dragon', label: 'Dragão', spawnAt: Math.round(last !== undefined ? last + R.dragonRespawn : R.dragonFirst) })
  }

  const grubsKilled = events.filter((e) => e.EventName === 'HordeKill').length
  if (t < R.grubsDespawn && grubsKilled < 3) out.push({ id: 'grubs', label: 'Vastilarvas', spawnAt: R.grubsSpawn })

  const heraldKilled = events.some((e) => e.EventName === 'HeraldKill')
  if (t < R.heraldDespawn && !heraldKilled) out.push({ id: 'herald', label: 'Arauto', spawnAt: R.heraldSpawn })

  const lastBaron = events.filter((e) => e.EventName === 'BaronKill').at(-1)?.EventTime
  out.push({ id: 'baron', label: 'Barão', spawnAt: Math.round(lastBaron !== undefined ? lastBaron + R.baronRespawn : R.baronSpawn) })

  out.push(...inhibitorTimers(data, me))

  return out.sort((a, b) => a.spawnAt - b.spawnAt)
}

/** Próxima compra possível: o item inteiro ou o componente mais caro que cabe no ouro. */
export function buyAlert(nextId: number | null, gold: number, owned: number[], sd: StaticData, buyer?: Buyer | null): OverlayState['buyAlert'] {
  if (!nextId) return null
  // Mesma conta da lista de compras, para a faixa e o painel nunca discordarem.
  const list = itemShopping(nextId, owned, gold, sd, buyer)
  if (!list) return null
  if (list.canFinish) return { itemId: nextId, full: true }
  const part = list.parts.find((p) => p.status === 'first')
  return part ? { itemId: part.id, full: false } : null
}

/** Novos itens fechados pelos inimigos desde a leitura anterior. */
export function newEnemyItems(
  prev: Map<string, Set<number>>,
  data: LiveGameData,
  me: LivePlayer,
  champs: ChampionSummary[],
  sd: StaticData,
): string[] {
  const out: string[] = []
  for (const p of (data.allPlayers ?? []).filter((x) => x.team !== me.team)) {
    const key = p.riotId ?? p.summonerName ?? p.championName
    const now = new Set(p.items.map((i) => i.itemID).filter((id) => isCompletedItem(id, sd) && !sd.items[String(id)]?.tags.includes('Boots')))
    const before = prev.get(key)
    if (before) for (const id of now) if (!before.has(id)) out.push(`${findChampion(p, champs)?.name ?? p.championName} fechou ${sd.items[String(id)]?.name ?? id}`)
    prev.set(key, now)
  }
  return out
}
