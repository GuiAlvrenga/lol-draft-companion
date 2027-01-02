import type { ChampionSummary, Lane, MonoEvidence, OtpBuild, OtpPlayer, RunePage, StaticData } from '../../shared/types'
import { traitsFor, type ChampionTraits } from './championTraits'
import type { MonoGame } from './providers/monoGames'
import { completeSkillOrder } from './providers/otpBuilds'

/**
 * Build recomendada pelo que os Monos fazem na SUA situação.
 *
 * Cada partida deles vota na runa, nos feitiços e nos itens que usou. O voto pesa
 * mais quanto mais parecida a partida é com a sua: mesmo oponente de rota, oponente
 * do mesmo tipo, mesmo suporte inimigo e um time inimigo parecido.
 */

export interface MonoSample {
  player: OtpPlayer
  games: MonoGame[]
}

export interface Situation {
  lane: Lane
  opponentKey: string
  /** Time inimigo por rota (o que já se sabe). */
  enemies: Partial<Record<Lane, string>>
}

/** Pesos do voto (escolhidos testando se acertam o que o Mono fez em partidas deixadas de fora). */
export const WEIGHTS = { base: 0.3, opponent: 4, kind: 2, support: 1, supportKind: 0.7, comp: 1 }
/** Abaixo disso não dá para dizer o que eles fazem. */
const MIN_GAMES = 15
const MIN_EXACT = 5

export type LaneKind = 'mage' | 'tank' | 'poke' | 'enchanter' | 'fighter' | 'assassin' | 'marksman'

export const KIND_LABEL: Record<LaneKind, string> = {
  mage: 'magos',
  tank: 'tanques',
  poke: 'campeões de poke',
  enchanter: 'suportes de proteção',
  fighter: 'lutadores',
  assassin: 'assassinos',
  marksman: 'atiradores',
}

/** Tipo do campeão na rota: é o que junta partidas parecidas quando faltam jogos contra ele mesmo. */
export function laneKind(c: Pick<ChampionSummary, 'id' | 'tags' | 'info'>, lane: Lane): LaneKind {
  const t = traitsFor(c)
  if (t.front >= 3 || (lane === 'UTILITY' && t.flags.includes('engage'))) return 'tank'
  if (lane === 'UTILITY') return t.flags.includes('poke') ? 'poke' : 'enchanter'
  if (c.tags[0] === 'Marksman') return 'marksman'
  if (c.tags[0] === 'Assassin') return 'assassin'
  if (t.dmg === 'AP' && t.front <= 1) return 'mage'
  if (c.tags[0] === 'Fighter' || t.front >= 1) return 'fighter'
  return 'mage'
}

interface Comp { ap: number; front: number; cc: number; heal: number }
function compOf(keys: string[], champ: (k: string) => ChampionSummary | undefined): Comp | null {
  const t = keys.map(champ).filter((c): c is ChampionSummary => !!c).map(traitsFor)
  if (t.length < 4) return null
  const avg = (f: (x: ChampionTraits) => number) => t.reduce((a, x) => a + f(x), 0) / t.length
  return { ap: avg((x) => (x.dmg === 'AP' ? 1 : x.dmg === 'MX' ? 0.5 : 0)), front: avg((x) => (x.front >= 2 ? 1 : 0)), cc: avg((x) => x.cc / 3), heal: avg((x) => (x.flags.includes('heal') ? 1 : 0)) }
}

/** Quanto a partida se parece com a situação. */
export function gameWeight(g: MonoGame, s: Situation, champ: (k: string) => ChampionSummary | undefined, w = WEIGHTS): number {
  let out = w.base
  const same = (lane: Lane, exact: number, kind: number) => {
    const theirs = g.enemies[lane]
    const mine = lane === s.lane ? s.opponentKey : s.enemies[lane]
    if (!theirs || !mine) return
    if (theirs === mine) out += exact
    const a = champ(theirs)
    const b = champ(mine)
    if (a && b && laneKind(a, lane) === laneKind(b, lane)) out += kind
  }
  same(s.lane, w.opponent, w.kind)
  if (s.lane === 'BOTTOM') same('UTILITY', w.support, w.supportKind)
  const a = compOf(Object.values(g.enemies), champ)
  const b = compOf(Object.values({ ...s.enemies, [s.lane]: s.opponentKey }), champ)
  if (a && b) {
    const dist = Math.abs(a.ap - b.ap) + Math.abs(a.front - b.front) + Math.abs(a.cc - b.cc) + Math.abs(a.heal - b.heal)
    out += w.comp * Math.max(0, 1 - dist)
  }
  return out
}

export const isBoots = (id: number, sd: StaticData) => sd.items[String(id)]?.tags.includes('Boots') ?? false
/** Item pronto (não é peça, bota nem consumível). */
export const isFinished = (id: number, sd: StaticData) => {
  const it = sd.items[String(id)]
  return !!it && it.gold >= 2000 && !it.tags.includes('Boots') && !it.tags.includes('Consumable')
}

/** Itens prontos de uma partida, na ordem de compra. */
export function finishedItems(g: MonoGame, sd: StaticData): number[] {
  return [...new Set(g.buys.map(([id]) => id).filter((id) => isFinished(id, sd)))]
}
const bootsOf = (g: MonoGame, sd: StaticData) => g.buys.map(([id]) => id).find((id) => id !== 1001 && isBoots(id, sd)) ?? null
/** Compra inicial: até 500 de ouro no primeiro minuto, sem o amuleto grátis. */
export function startOf(g: MonoGame, sd: StaticData): number[] {
  const out: number[] = []
  let gold = 0
  for (const [id, minute] of g.buys) {
    const cost = sd.items[String(id)]?.gold ?? 0
    if (minute > 1 || !cost || gold + cost > 500) continue
    gold += cost
    out.push(id)
  }
  return out.sort((a, b) => a - b)
}

type Vote = { g: MonoGame; w: number; /** De quem é a partida, só quando foi contra o seu oponente. */ vs?: string }

/**
 * Quando os Monos concordam contra o seu oponente (6+ jogos de 4+ players, 60% igual),
 * vale o que eles fazem ali, mesmo que no geral façam outra coisa. Com menos que isso é acaso.
 */
function clearVs<T>(votes: Vote[], pick: (g: MonoGame) => T | null, key: (v: T) => string): string | null {
  const count = new Map<string, number>()
  const who = new Set<string>()
  let n = 0
  for (const { g, vs } of votes) {
    const v = vs ? pick(g) : null
    if (v === null) continue
    n++
    who.add(vs!)
    count.set(key(v), (count.get(key(v)) ?? 0) + 1)
  }
  if (n < 6 || who.size < 4) return null
  const top = [...count].sort((a, b) => b[1] - a[1])[0]
  return top[1] / n >= 0.6 ? top[0] : null
}

function vote<T>(votes: Vote[], pick: (g: MonoGame) => T | null, key: (v: T) => string = String): T | null {
  const acc = new Map<string, { v: T; w: number }>()
  for (const { g, w } of votes) {
    const v = pick(g)
    if (v === null) continue
    const k = key(v)
    const cur = acc.get(k)
    if (cur) cur.w += w
    else acc.set(k, { v, w })
  }
  const clear = clearVs(votes, pick, key)
  if (clear !== null) return acc.get(clear)!.v
  return [...acc.values()].sort((a, b) => b.w - a.w)[0]?.v ?? null
}

export const keystone = (r: RunePage) => r.selectedPerkIds[0]
const spellKey = (s: readonly number[]) => [...s].sort((a, b) => a - b).join(',')
const list = (v: number[]) => v.join(',')

/** A habilidade que chega primeiro ao nível 5, depois a segunda. */
function priorityOf(skills: string): string[] {
  const basic = ['Q', 'W', 'E']
  const at = (s: string) => {
    let n = 0
    for (let i = 0; i < skills.length; i++) if (skills[i] === s && ++n === 5) return i
    return 100 - n
  }
  return skills.length >= 9 ? basic.sort((a, b) => at(a) - at(b)) : []
}

/** A build votada. Os itens saem só das partidas com a runa escolhida, para não misturar duas builds. */
export function voteBuild(votes: Vote[], sd: StaticData): OtpBuild | null {
  const ks = vote(votes, (g) => keystone(g.runes))
  if (ks === null) return null
  const withRune = votes.filter((v) => keystone(v.g.runes) === ks)
  const perks = (r: RunePage) => list(r.selectedPerkIds.slice(0, 6))
  const page = vote(withRune, (g) => g.runes, perks)!
  const runes = vote(withRune.filter((v) => perks(v.g.runes) === perks(page)), (g) => g.runes, (r) => list(r.selectedPerkIds))

  const core: number[] = []
  let pool = withRune
  for (let i = 0; i < 3; i++) {
    const next = vote(pool, (g) => finishedItems(g, sd).filter((id) => !core.includes(id))[0] ?? null)
    if (next === null) break
    core.push(next)
    // O próximo item sai de quem também fez este; se sobra pouca gente, volta para todos com a runa.
    const same = withRune.filter((v) => core.every((id) => finishedItems(v.g, sd).includes(id)))
    pool = same.filter((v) => finishedItems(v.g, sd).length > core.length).length >= 4 ? same : withRune
  }
  const extra = new Map<number, number>()
  for (const { g, w } of withRune) for (const id of finishedItems(g, sd)) if (!core.includes(id)) extra.set(id, (extra.get(id) ?? 0) + w)

  const first = core[0]
  const alike = withRune.filter((v) => finishedItems(v.g, sd)[0] === first)
  const skillPool = alike.length >= 4 ? alike : withRune
  const priority = vote(skillPool, (g) => { const p = priorityOf(g.skills); return p.length ? p : null }, (p) => p.join('')) ?? []
  const starts = skillPool.filter((v) => v.g.skills.length >= 6 && (!priority.length || priorityOf(v.g.skills).join('') === priority.join('')))
  const early = vote(starts, (g) => g.skills.slice(0, 6)) ?? ''

  return {
    games: withRune.length,
    winRate: Math.round((withRune.filter((v) => v.g.win).length / withRune.length) * 1000) / 10,
    runes,
    spells: vote(votes, (g) => g.spells, spellKey),
    startItems: vote(withRune, (g) => { const s = startOf(g, sd); return s.length ? s : null }, list) ?? [],
    boots: vote(withRune, (g) => bootsOf(g, sd)),
    coreItems: core,
    situational: [...extra].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id]) => id),
    skillPriority: priority,
    skillOrder: early ? completeSkillOrder([...early], priority) : [],
  }
}

/** Recomendação para a situação, com a conta que a explica. */
export function monoPick(samples: MonoSample[], s: Situation, champions: ChampionSummary[], sd: StaticData): { build: OtpBuild; runeOptions: OtpBuild[]; evidence: MonoEvidence; inScope: (g: MonoGame) => boolean } | null {
  const byKey = new Map(champions.map((c) => [c.key, c]))
  const champ = (k: string) => byKey.get(k)
  const mine = samples.map((x) => ({ ...x, games: x.games.filter((g) => g.lane === s.lane) })).filter((x) => x.games.length)
  const all = mine.flatMap((x) => x.games)
  if (all.length < MIN_GAMES) return null
  const votes: Vote[] = mine.flatMap((x) => x.games.map((g) => ({ g, w: gameWeight(g, s, champ), vs: g.enemies[s.lane] === s.opponentKey ? x.player.id : undefined })))
  const build = voteBuild(votes, sd)
  if (!build?.runes || !build.spells) return null

  const opp = champ(s.opponentKey)
  const kind = opp ? laneKind(opp, s.lane) : null
  const exact = (g: MonoGame) => g.enemies[s.lane] === s.opponentKey
  const sameKind = (g: MonoGame) => { const e = champ(g.enemies[s.lane] ?? ''); return !!e && laneKind(e, s.lane) === kind }
  // A conta mostrada usa o recorte mais específico que tem jogos suficientes.
  const nExact = all.filter(exact).length
  const scope: MonoEvidence['scope'] = nExact >= MIN_EXACT ? 'opponent' : all.filter(sameKind).length >= MIN_EXACT ? 'kind' : 'all'
  const inScope = scope === 'opponent' ? exact : scope === 'kind' ? sameKind : () => true

  const ks = keystone(build.runes)
  const sp = spellKey(build.spells)
  const item = build.coreItems[0] ?? null
  const count = (games: MonoGame[]) => ({
    games: games.length,
    rune: games.filter((g) => keystone(g.runes) === ks).length,
    spells: games.filter((g) => spellKey(g.spells) === sp).length,
    /** Jogos que acabaram antes do primeiro item não contam para o item. */
    itemGames: games.filter((g) => finishedItems(g, sd).length).length,
    item: games.filter((g) => finishedItems(g, sd)[0] === item).length,
  })
  const scoped = all.filter(inScope)
  const runes = new Map<number, number>()
  for (const g of scoped) runes.set(keystone(g.runes), (runes.get(keystone(g.runes)) ?? 0) + 1)
  // As outras runas do recorte, cada uma com os itens feitos com ela.
  const options = [...runes].sort((a, b) => b[1] - a[1]).slice(0, 4)
  if (!options.some(([id]) => id === ks)) options.push([ks, 0])
  const runeOptions = options.flatMap(([id, games]) => {
    const b = id === ks ? build : voteBuild(votes.filter((v) => keystone(v.g.runes) === id), sd)
    return b ? [{ ...b, games }] : []
  })
  return {
    build,
    runeOptions,
    inScope,
    evidence: {
      scope,
      kindLabel: kind ? KIND_LABEL[kind] : null,
      pick: { rune: ks, spells: build.spells, item },
      opponentGames: nExact,
      here: count(scoped),
      overall: count(all),
      runes: [...runes].sort((a, b) => b[1] - a[1]).map(([id, games]) => ({ id, games })),
      players: mine
        .map((x) => ({ name: x.player.alias ?? x.player.name, tier: x.player.tier, lp: x.player.lp, ...count(x.games.filter(inScope)) }))
        .filter((p) => p.games > 0),
    },
  }
}
