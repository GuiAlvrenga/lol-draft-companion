import type { ChampionSummary, FavoriteBuild, OtpBuild, OtpPlayer, StaticData } from '../../shared/types'
import { traitsFor } from './championTraits'

/**
 * Monta a lista de builds mostrada no Draft e no overlay:
 *   Favorita (sua) → Mais popular (agregada) → Maior WR → players (Mono/Main/Especialista)
 * e marca qual delas encaixa melhor contra a comp inimiga.
 */

function mode<T>(entries: { value: T; weight: number }[], key: (v: T) => string): T | null {
  const acc = new Map<string, { value: T; weight: number }>()
  for (const e of entries) {
    const k = key(e.value)
    const cur = acc.get(k)
    if (cur) cur.weight += e.weight
    else acc.set(k, { value: e.value, weight: e.weight })
  }
  let best: { value: T; weight: number } | null = null
  for (const v of acc.values()) if (!best || v.weight > best.weight) best = v
  return best?.value ?? null
}

function rankItems(lists: { items: number[]; weight: number }[], exclude: Set<number>, limit: number): number[] {
  const counts = new Map<number, number>()
  for (const l of lists) for (const id of l.items) if (!exclude.has(id)) counts.set(id, (counts.get(id) ?? 0) + l.weight)
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([id]) => id)
}

/** Build "Mais popular": o que mais aparece entre os players, pesado pelas partidas de cada um. */
export function popularBuild(players: OtpPlayer[]): OtpPlayer | null {
  const withBuild = players.filter((p) => p.build)
  if (withBuild.length < 2) return null
  const w = (p: OtpPlayer) => p.build!.games || p.games || 1
  const builds = withBuild.map((p) => ({ b: p.build!, weight: w(p) }))

  const runes = mode(builds.filter((x) => x.b.runes).map((x) => ({ value: x.b.runes!, weight: x.weight })), (r) => r.selectedPerkIds.join(','))
  const spells = mode(builds.filter((x) => x.b.spells).map((x) => ({ value: x.b.spells!, weight: x.weight })), (s) => [...s].sort().join(','))
  const start = mode(builds.filter((x) => x.b.startItems.length).map((x) => ({ value: x.b.startItems, weight: x.weight })), (s) => [...s].sort().join(','))
  const boots = mode(builds.filter((x) => x.b.boots).map((x) => ({ value: x.b.boots!, weight: x.weight })), String)
  const coreLen = Math.round(builds.reduce((a, x) => a + x.b.coreItems.length, 0) / builds.length) || 3
  const core = rankItems(builds.map((x) => ({ items: x.b.coreItems, weight: x.weight })), new Set(boots ? [boots] : []), coreLen)
  // Na ordem em que os players costumam comprar, não na de quantos usam: o overlay segue esta lista.
  const position = (id: number) => {
    const at = builds.flatMap((x) => (x.b.coreItems.includes(id) ? [{ i: x.b.coreItems.indexOf(id), w: x.weight }] : []))
    return at.reduce((a, x) => a + x.i * x.w, 0) / (at.reduce((a, x) => a + x.w, 0) || 1)
  }
  core.sort((a, b) => position(a) - position(b))
  const situational = rankItems(
    builds.map((x) => ({ items: [...x.b.coreItems, ...x.b.situational], weight: x.weight })),
    new Set([...core, ...(boots ? [boots] : [])]),
    8,
  )
  // A ordem de skill vem de quem joga com esses itens: em campeão com duas builds, a mais comum no geral pode ser a da outra.
  const shared = (b: OtpBuild) => b.coreItems.filter((id) => core.includes(id)).length
  const withSkills = builds.filter((x) => x.b.skillPriority.length && x.b.skillOrder.length)
  const alike = withSkills.filter((x) => shared(x.b) > 0)
  const skills = (alike.length ? alike : withSkills).map((x) => ({ b: x.b, weight: x.weight * Math.max(1, shared(x.b)) }))
  const priority = mode(skills.map((x) => ({ value: x.b.skillPriority, weight: x.weight })), (s) => s.join(''))
  const orders = skills.filter((x) => x.b.skillPriority.join('') === priority?.join('')).map((x) => ({ value: x.b.skillOrder, weight: x.weight }))
  // Primeiro o começo mais comum (níveis 1 a 3), depois a ordem inteira: sequências de 18 níveis quase nunca se repetem.
  const start3 = mode(orders, (s) => s.slice(0, 3).join(''))?.slice(0, 3).join('')
  const order = mode(orders.filter((o) => o.value.slice(0, 3).join('') === start3), (s) => s.join(''))

  const games = withBuild.reduce((a, p) => a + p.games, 0)
  const wins = withBuild.reduce((a, p) => a + (p.games * p.winRate) / 100, 0)
  const build: OtpBuild = {
    games,
    winRate: games ? Math.round((wins / games) * 1000) / 10 : null,
    runes,
    spells,
    startItems: start ?? [],
    boots,
    coreItems: core,
    situational,
    skillPriority: priority ?? [],
    skillOrder: order ?? [],
  }
  return {
    id: 'popular',
    kind: 'Mais popular',
    playRate: null,
    proStreamer: null,
    vsComp: null,
    name: 'Mais popular',
    tag: '',
    alias: null,
    region: `${withBuild.length} Monos`,
    tier: '',
    lp: 0,
    games,
    winRate: build.winRate ?? 0,
    rank: 0,
    build,
  }
}

/** "Mais popular" de cada runa principal: quem usa aquela runa, com os itens feitos com ela. */
function popularRunes(players: OtpPlayer[]): OtpBuild[] {
  const ks = (b: OtpBuild) => b.runes!.selectedPerkIds[0]
  const all = players.flatMap((p) => (p.runeOptions ?? []).map((build) => ({ ...p, build, games: build.games, winRate: build.winRate ?? 50 })))
  return [...new Set(all.map((p) => ks(p.build)))]
    .flatMap((id) => popularBuild(all.filter((p) => ks(p.build) === id))?.build ?? [])
    .sort((a, b) => b.games - a.games)
}

/** Player com maior win rate (com amostra mínima), puxando para 50% quem tem poucas partidas. */
export function bestWinRate(players: OtpPlayer[]): OtpPlayer | null {
  const adj = (p: OtpPlayer) => (p.winRate * p.games + 50 * 30) / (p.games + 30)
  const pool = players.filter((p) => p.build && p.games >= 30)
  if (pool.length < 2) return null
  const best = pool.reduce((a, b) => (adj(b) > adj(a) ? b : a))
  return { ...best, id: `bestwr-${best.id}`, kind: 'Maior WR' }
}

export function favoriteEntry(fav: FavoriteBuild): OtpPlayer {
  return {
    id: 'favorite',
    kind: 'Favorita',
    playRate: null,
    proStreamer: null,
    vsComp: null,
    name: fav.label,
    tag: '',
    alias: null,
    region: 'Sua build',
    tier: '',
    lp: 0,
    games: fav.build.games,
    winRate: fav.build.winRate ?? 0,
    rank: 0,
    build: fav.build,
  }
}

// ---------------------------------------------------------------------------
// Build contra a comp inimiga

export interface CompNeeds {
  armor: number
  mr: number
  antiheal: number
  armorpen: number
  magicpen: number
  /** Texto curto do que pesa mais na comp (ex.: "muito AD"). */
  label: string | null
}

export function compNeeds(enemies: ChampionSummary[]): CompNeeds {
  const needs: CompNeeds = { armor: 0, mr: 0, antiheal: 0, armorpen: 0, magicpen: 0, label: null }
  if (!enemies.length) return needs
  let ad = 0
  let ap = 0
  let tanks = 0
  let heal = 0
  for (const c of enemies) {
    const t = traitsFor(c)
    if (t.dmg === 'AD') ad += 1
    else if (t.dmg === 'AP') ap += 1
    else {
      ad += 0.5
      ap += 0.5
    }
    if (t.front >= 3) tanks += 1
    if (t.flags.includes('heal')) heal += 1
  }
  needs.armor = Math.max(0, ad - 2)
  needs.mr = Math.max(0, ap - 2)
  needs.antiheal = heal >= 2 ? heal : 0
  needs.armorpen = tanks >= 2 ? tanks : 0
  needs.magicpen = tanks >= 2 ? tanks : 0
  const labels: string[] = []
  if (ad >= 4) labels.push('muito AD')
  else if (ap >= 4) labels.push('muito AP')
  if (tanks >= 2) labels.push(`${tanks} tanques`)
  if (heal >= 2) labels.push('cura alta')
  needs.label = labels.join(', ') || null
  return needs
}

/** Marca a build que mais responde ao que a comp inimiga pede (itens defensivos/penetração/anti-cura). */
export function markBestVsComp(entries: OtpPlayer[], enemies: ChampionSummary[], sd: StaticData | null): OtpPlayer[] {
  const needs = compNeeds(enemies)
  if (!sd || !needs.label) return entries.map((e) => ({ ...e, vsComp: null }))
  const score = (b: OtpBuild) => {
    let s = 0
    for (const id of [...b.coreItems, ...b.situational.slice(0, 4)]) {
      const tags = sd.items[String(id)]?.tags ?? []
      if (tags.includes('Armor')) s += needs.armor
      if (tags.includes('SpellBlock')) s += needs.mr
      if (tags.includes('AntiHeal')) s += needs.antiheal * 1.5
      if (tags.includes('ArmorPenetration')) s += needs.armorpen
      if (tags.includes('MagicPenetration')) s += needs.magicpen
    }
    return s
  }
  let bestIdx = -1
  let bestScore = 0
  entries.forEach((e, i) => {
    if (!e.build || e.kind === 'Favorita') return
    const s = score(e.build)
    if (s > bestScore) {
      bestScore = s
      bestIdx = i
    }
  })
  return entries.map((e, i) => ({ ...e, vsComp: i === bestIdx ? `Melhor vs ${needs.label}` : null }))
}

/** Lista final, na ordem em que aparece para você. */
export function assembleBuilds(players: OtpPlayer[], favorite: FavoriteBuild | null, enemies: ChampionSummary[], sd: StaticData | null): OtpPlayer[] {
  const list: OtpPlayer[] = []
  if (favorite) list.push(favoriteEntry(favorite))
  const popular = popularBuild(players)
  if (popular) list.push({ ...popular, runeOptions: popularRunes(players) })
  const best = bestWinRate(players)
  if (best) list.push(best)
  list.push(...players.filter((p) => p.build))
  return markBestVsComp(list, enemies, sd)
}
