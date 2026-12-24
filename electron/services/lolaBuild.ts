import type { LanePhase, LanePlan, OtpBuild, OtpPlayer, StaticData } from '../../shared/types'
import { completeSkillOrder, orderShards } from './providers/otpBuilds'
import type { ArenaSets, LolaBuildPage, LolaMatchup, LolaSummary } from './providers/matchupStats'
import type { ChampionTraits } from './championTraits'

/**
 * Converte as páginas do Lolalytics (matchup, ARAM e Arena) para o formato de
 * build do app e monta o plano da lane a partir do win rate por duração.
 */

/** Ordem das árvores no Lolalytics (page.pri/page.sec), usada se o Data Dragon não tiver a runa. */
const STYLE_BY_INDEX = [8000, 8100, 8200, 8400, 8300]

const SKILL_BY_DIGIT: Record<string, string> = { '1': 'Q', '2': 'W', '3': 'E', '4': 'R' }

export function summaryToBuild(sum: LolaSummary | null, page: { n: number; wr: number }, sd: StaticData | null): OtpBuild | null {
  if (!sum) return null
  const isBoots = (id: number) => Boolean(sd?.items[String(id)]?.tags.includes('Boots'))

  let runes: OtpBuild['runes'] = null
  const r = sum.runes
  if (r?.set?.pri?.length === 4 && r.set.sec?.length === 2) {
    const styleOf = (perk: number, idx: number) => sd?.runeStyle?.[String(perk)] ?? STYLE_BY_INDEX[idx] ?? 8000
    runes = {
      primaryStyleId: styleOf(r.set.pri[0], r.page?.pri),
      subStyleId: styleOf(r.set.sec[0], r.page?.sec),
      selectedPerkIds: [...r.set.pri, ...r.set.sec, ...orderShards(r.set.mod ?? [])],
    }
  }

  const items = sum.items ?? {}
  const main = [items.item1?.id, items.item2?.id, items.item3?.id].filter((id): id is number => typeof id === 'number' && id > 0)
  const later = [...(items.item4 ?? []), ...(items.item5 ?? []), ...(items.item6 ?? [])].map((x) => x.id).filter((id) => id > 0)
  const boots = [...main, ...later].find(isBoots) ?? null
  const core: number[] = main.filter((id) => !isBoots(id))
  for (const id of later) {
    if (core.length >= 3) break
    if (!isBoots(id) && !core.includes(id)) core.push(id)
  }
  const situational = [...new Set(later)].filter((id) => !core.includes(id) && id !== boots && !isBoots(id)).slice(0, 6)

  const priority = (sum.skillpriority?.id ?? '').split('').filter((c) => 'QWE'.includes(c))
  const early = String(sum.skillorder?.id ?? '')
    .split('')
    .map((d) => SKILL_BY_DIGIT[d])
    .filter(Boolean)

  return {
    games: page.n,
    winRate: Number.isFinite(page.wr) && page.wr > 0 ? Math.round(page.wr * 10) / 10 : null,
    runes,
    spells: sum.sums?.ids?.length === 2 ? [sum.sums.ids[0], sum.sums.ids[1]] : null,
    startItems: items.start?.set ?? [],
    boots,
    coreItems: core,
    situational,
    skillPriority: priority,
    skillOrder: early.length ? completeSkillOrder(early, priority) : [],
  }
}

function aggregatePlayer(id: string, kind: OtpPlayer['kind'], name: string, region: string, build: OtpBuild): OtpPlayer {
  return {
    id,
    kind,
    playRate: null,
    proStreamer: null,
    vsComp: null,
    name,
    tag: '',
    alias: null,
    region,
    tier: '',
    lp: 0,
    games: build.games,
    winRate: build.winRate ?? 0,
    rank: 0,
    build,
  }
}

/** Build "Vs <oponente>": a mais jogada nessa matchup específica. */
export function matchupPlayer(m: LolaMatchup | null, enemyName: string, sd: StaticData | null): OtpPlayer | null {
  if (!m || m.n < 30) return null
  const build = summaryToBuild(m.pick, m, sd)
  if (!build || (!build.coreItems.length && !build.runes)) return null
  return aggregatePlayer('vs', 'Vs oponente', `Vs ${enemyName}`, `${m.n.toLocaleString('pt-BR')} jogos`, build)
}

/** ARAM: a build mais jogada e a de maior WR. */
export function aramPlayers(page: LolaBuildPage | null, sd: StaticData | null): OtpPlayer[] {
  if (!page) return []
  const out: OtpPlayer[] = []
  const pick = summaryToBuild(page.pick, page, sd)
  if (pick) out.push(aggregatePlayer('aram-pick', 'Mais popular', 'Mais popular', 'ARAM', pick))
  const win = summaryToBuild(page.win, page, sd)
  if (win && JSON.stringify(win.coreItems) !== JSON.stringify(pick?.coreItems)) {
    out.push(aggregatePlayer('aram-win', 'Maior WR', 'Maior WR', 'ARAM', { ...win, winRate: page.win?.items?.item1?.wr ?? win.winRate }))
  }
  return out
}

/** Arena: o conjunto de itens mais usado e o que mais tira 1º lugar (com amostra mínima). */
export function arenaPlayers(arena: ArenaSets | null): OtpPlayer[] {
  if (!arena?.sets.length) return []
  const toBuild = (s: ArenaSets['sets'][number]): OtpBuild => ({
    games: s.games,
    winRate: s.games ? Math.round((s.wins / s.games) * 1000) / 10 : null,
    runes: null,
    spells: null,
    startItems: [],
    boots: null,
    coreItems: s.items,
    situational: [],
    skillPriority: [],
    skillOrder: [],
  })
  const popular = arena.sets[0]
  const out = [aggregatePlayer('arena-pick', 'Mais popular', 'Mais popular', 'Arena', toBuild(popular))]
  const minGames = Math.max(30, Math.round(popular.games * 0.1))
  const best = arena.sets.filter((s) => s.games >= minGames && s !== popular).sort((a, b) => b.wins / b.games - a.wins / a.games)[0]
  if (best && best.wins / best.games > popular.wins / Math.max(1, popular.games)) out.push(aggregatePlayer('arena-win', 'Maior WR', 'Mais 1º lugares', 'Arena', toBuild(best)))
  return out
}

/** Faixas de duração do Lolalytics: 1 = até 15 min, 2 = 15–20 … 6 = 35–40, 7 = 40+. */
const PHASES: { id: LanePhase['id']; label: string; buckets: string[] }[] = [
  { id: 'early', label: 'Cedo (até 25 min)', buckets: ['1', '2', '3'] },
  { id: 'mid', label: 'Meio (25–35 min)', buckets: ['4', '5'] },
  { id: 'late', label: 'Tarde (35+ min)', buckets: ['6', '7'] },
]

const MIN_PHASE_GAMES = 60

/**
 * Plano da lane. Os WRs por fase ficam na mesma escala do resto do app:
 * o WR geral da matchup que o app mostra (já normalizado) mais a diferença
 * de cada fase em relação ao WR geral da página de matchup.
 */
export function buildLanePlan(args: {
  enemyKey: string
  enemyName: string
  mine: LolaMatchup
  theirs: LolaMatchup | null
  /** WR da matchup na escala do app (50 = equilibrado); null usa o da página. */
  matchupWr: number | null
  myBuild: OtpBuild | null
  myTraits: ChampionTraits | null
  enemyTraits: ChampionTraits | null
  sd: StaticData | null
}): LanePlan {
  const { mine, theirs, sd } = args
  const base = args.matchupWr ?? mine.wr
  const phases: LanePhase[] = PHASES.map((p) => {
    let games = 0
    let wins = 0
    for (const b of p.buckets) {
      games += mine.time[b]?.games ?? 0
      wins += mine.time[b]?.wins ?? 0
    }
    if (games < MIN_PHASE_GAMES) return { id: p.id, label: p.label, wr: null, games, edge: null }
    const wr = Math.round((base + ((wins / games) * 100 - mine.wr)) * 10) / 10
    const edge: LanePhase['edge'] = wr >= 51.5 ? 'me' : wr <= 48.5 ? 'enemy' : 'even'
    return { id: p.id, label: p.label, wr, games, edge }
  })

  const itemName = (id: number | undefined) => (id ? (sd?.items[String(id)]?.name ?? null) : null)
  const spikesFor = (build: OtpBuild | null, traits: ChampionTraits | null): string[] => {
    const out = ['Nível 6 (ult)']
    const first = itemName(build?.coreItems[0])
    const second = itemName(build?.coreItems[1])
    if (first) out.push(`1º item: ${first}`)
    if (second) out.push(`2 itens: + ${second}`)
    if (traits) out.push(traits.late >= 3 ? 'Escala muito no fim' : traits.late === 0 ? 'Forte cedo, cai no fim' : 'Escala normal')
    return out
  }
  const theirBuild = theirs ? summaryToBuild(theirs.pick, theirs, sd) : null

  return {
    enemyKey: args.enemyKey,
    games: mine.n,
    phases,
    spikes: { me: spikesFor(args.myBuild, args.myTraits), enemy: spikesFor(theirBuild, args.enemyTraits) },
    tip: laneTip(phases, args.enemyName),
  }
}

export function laneTip(phases: LanePhase[], enemy: string): string {
  const [early, mid, late] = phases.map((p) => p.edge)
  if (!phases.some((p) => p.edge)) return `Poucos jogos dessa matchup para dizer quem é mais forte em cada fase.`
  const mine = phases.filter((p) => p.edge === 'me').length
  const theirs = phases.filter((p) => p.edge === 'enemy').length
  if (early === 'enemy' && (late === 'me' || mid === 'me')) return `Jogue seguro no começo e farme: ${enemy} é mais forte cedo, e você fica mais forte depois.`
  if (early === 'me' && (late === 'enemy' || mid === 'enemy')) return `Pressione cedo e tente abrir vantagem: ${enemy} fica mais forte com o tempo.`
  if (theirs && !mine) {
    if (late === 'enemy' && (early === 'enemy' || mid === 'enemy')) return `${enemy} é mais forte na maior parte do jogo: jogue pelo seu time e evite trocas longas.`
    if (late === 'enemy') return `Equilibrado no começo, mas ${enemy} fica mais forte no fim: tente decidir a partida antes.`
    return `${enemy} é mais forte ${mid === 'enemy' ? 'até o meio do jogo' : 'no começo'}: segure a lane sem arriscar; depois fica equilibrado.`
  }
  if (mine && !theirs) {
    if (late === 'me' && (early === 'me' || mid === 'me')) return `Matchup boa na maior parte do jogo: jogue agressivo contra ${enemy}.`
    if (late === 'me') return `Equilibrado no começo; você ganha força no fim. Não force lutas cedo.`
    return `Você é mais forte ${mid === 'me' ? 'até o meio do jogo' : 'no começo'}: use essa janela para abrir vantagem contra ${enemy}.`
  }
  return `Matchup equilibrada: quem jogar melhor a lane ganha.`
}
