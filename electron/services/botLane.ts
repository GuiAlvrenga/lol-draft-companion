import type { BotLaneAnalysis, BotLaneLine, BotLanePick, ChampionSummary, DraftSlot, Lane } from '../../shared/types'
import { classifyMatchup } from './draftEngine'
import { lolalyticsSlug, type CounterTable, type MatchupStats, type TeamTable } from './providers/matchupStats'

/**
 * Análise 2v2 da rota de baixo: você contra o ADC e o suporte inimigos,
 * a sua dupla jogando junta e a dupla deles jogando junta (Lolalytics).
 */

const MIN_GAMES = 30
const MIN_PICK_GAMES = 2000

type Stats = Pick<MatchupStats, 'counters' | 'team'>

const round1 = (n: number) => Math.round(n * 10) / 10

function partnerLane(role: 'BOTTOM' | 'UTILITY'): 'BOTTOM' | 'UTILITY' {
  return role === 'BOTTOM' ? 'UTILITY' : 'BOTTOM'
}

/** Campeão de uma rota (travado ou hover). */
function inLane(slots: DraftSlot[], lane: Lane, skipMe = true): DraftSlot | null {
  return slots.find((s) => s.lane === lane && s.championKey && (!skipMe || !s.isMe)) ?? null
}

function slugOf(champs: Record<string, ChampionSummary>, key: string | null): string | null {
  const c = key ? champs[key] : undefined
  return c ? lolalyticsSlug(c.id) : null
}

function entry(table: CounterTable | null, key: string | null, avg: number): { wr: number; games: number } | null {
  const e = key ? table?.vs[key] : undefined
  if (!e || !Number.isFinite(e.vsWr) || e.n < MIN_GAMES) return null
  return { wr: round1(e.vsWr - (avg - 50)), games: e.n }
}

function teamEntry(table: TeamTable | null, lane: Lane, key: string | null, avg: number): { wr: number; games: number } | null {
  const e = key ? table?.byLane[lane]?.[key] : undefined
  if (!e || !Number.isFinite(e.vsWr) || e.n < MIN_GAMES) return null
  return { wr: round1(e.vsWr - (avg - 50)), games: e.n }
}

/** Média das linhas; a sinergia da dupla deles conta a favor de quem está contra. */
export function botLaneScore(lines: BotLaneLine[]): number | null {
  if (!lines.length) return null
  const deltas = lines.map((l) => (l.id === 'theirDuo' ? 50 - l.wr : l.wr - 50))
  return round1(50 + deltas.reduce((a, b) => a + b, 0) / deltas.length)
}

/** Dica curta a partir dos números (a linha que mais pesa decide). */
export function botLaneTip(lines: BotLaneLine[], champs: Record<string, ChampionSummary>): string | null {
  if (!lines.length) return null
  const name = (k: string) => champs[k]?.name ?? '?'
  const pct = (n: number) => `${n.toFixed(1).replace('.', ',')}%`
  // Do ponto de vista seu: positivo = bom para você.
  const signed = lines.map((l) => ({ l, d: l.id === 'theirDuo' ? 50 - l.wr : l.wr - 50 }))
  if (lines.length >= 3 && signed.every((x) => x.d >= 0.5)) {
    return 'Os números estão a seu favor: bot bom para jogar agressivo cedo.'
  }
  if (lines.length >= 3 && signed.every((x) => x.d <= -0.5)) {
    return 'Os números estão contra você: farme seguro, jogue pelo seu time e espere o jungle.'
  }
  const worst = [...signed].sort((a, b) => a.d - b.d)[0]
  const best = [...signed].sort((a, b) => b.d - a.d)[0]
  const pick = Math.abs(worst.d) >= Math.abs(best.d) ? worst : best
  const { l, d } = pick
  if (Math.abs(d) < 1) return 'Bot equilibrado: quem acertar as trocas e o nível 2 sai na frente.'
  if (d < 0) {
    if (l.id === 'vsAdc') return `Você perde a lane contra ${name(l.keys[1])} (${pct(l.wr)}): farme seguro e troque só com o seu parceiro por perto.`
    if (l.id === 'vsSup') return `O problema é ${name(l.keys[1])} (${pct(l.wr)}): jogue com cuidado quando estiver na lane.`
    if (l.id === 'duo') return `A sua dupla rende pouco junta (${pct(l.wr)}): joguem com calma e esperem o jungle.`
    return `A dupla deles funciona bem junta (${pct(l.wr)}): evite brigar 2v2 cedo.`
  }
  if (l.id === 'vsAdc') return `Você ganha a lane contra ${name(l.keys[1])} (${pct(l.wr)}): procure trocas cedo.`
  if (l.id === 'vsSup') return `Você joga bem contra ${name(l.keys[1])} (${pct(l.wr)}): aproveite os erros.`
  if (l.id === 'duo') return `A sua dupla funciona muito bem junta (${pct(l.wr)}): joguem agressivo no 2v2.`
  return `A dupla deles rende pouco junta (${pct(l.wr)}): pressione cedo.`
}

function topPicks(map: Record<string, { vsWr: number; n: number }> | undefined, avg: number, skip: Set<string>, best: boolean, count: number): BotLanePick[] {
  if (!map) return []
  return Object.entries(map)
    .filter(([k, e]) => !skip.has(k) && e.n >= MIN_PICK_GAMES && Number.isFinite(e.vsWr))
    .map(([k, e]) => ({ championKey: k, wr: round1(e.vsWr - (avg - 50)), games: e.n }))
    // Só entra quem ajuda de verdade (acima de 50%) ou atrapalha de verdade (abaixo de 50%).
    .filter((p) => (best ? p.wr > 50 : p.wr < 50))
    .sort((a, b) => (best ? b.wr - a.wr : a.wr - b.wr))
    .slice(0, count)
}

export async function analyzeBotLane(
  input: { myLane: Lane | null; myKey: string | null; allies: DraftSlot[]; enemies: DraftSlot[]; unavailable: Set<string> },
  stats: Stats,
  champs: Record<string, ChampionSummary>,
): Promise<BotLaneAnalysis | null> {
  const { myLane, myKey, allies, enemies, unavailable } = input
  if (!myKey || (myLane !== 'BOTTOM' && myLane !== 'UTILITY')) return null
  const role = myLane
  const other = partnerLane(role)
  const mySlug = slugOf(champs, myKey)
  if (!mySlug) return null

  const partner = inLane(allies, other)?.championKey ?? null
  const enemyAdc = inLane(enemies, 'BOTTOM')?.championKey ?? null
  const enemySup = inLane(enemies, 'UTILITY')?.championKey ?? null
  const enemyOtherLane = role === 'BOTTOM' ? enemySup : enemyAdc
  const theirAnchor = enemyAdc && enemySup ? enemyAdc : null

  const [vsSame, vsOther, myTeam, theirTeam] = await Promise.all([
    stats.counters(mySlug, role, role).catch(() => null),
    stats.counters(mySlug, role, other).catch(() => null),
    stats.team(mySlug, role).catch(() => null),
    theirAnchor ? stats.team(slugOf(champs, theirAnchor)!, 'BOTTOM').catch(() => null) : Promise.resolve(null),
  ])
  const avg = vsSame?.avgWr ?? vsOther?.avgWr ?? 50

  const lines: BotLaneLine[] = []
  const adcLine = entry(role === 'BOTTOM' ? vsSame : vsOther, enemyAdc, avg)
  if (adcLine && enemyAdc) lines.push({ id: 'vsAdc', keys: [myKey, enemyAdc], ...adcLine })
  const supLine = entry(role === 'BOTTOM' ? vsOther : vsSame, enemySup, avg)
  if (supLine && enemySup) lines.push({ id: 'vsSup', keys: [myKey, enemySup], ...supLine })
  const duo = teamEntry(myTeam, other, partner, avg)
  if (duo && partner) lines.push({ id: 'duo', keys: [myKey, partner], ...duo })
  const theirs = enemyAdc && enemySup ? teamEntry(theirTeam, 'UTILITY', enemySup, avg) : null
  if (theirs && enemyAdc && enemySup) lines.push({ id: 'theirDuo', keys: [enemyAdc, enemySup], ...theirs })

  const skip = new Set(unavailable)
  for (const s of [...allies, ...enemies]) if (s.championKey) skip.add(s.championKey)
  skip.add(myKey)
  const lockedPartner = allies.find((a) => a.lane === other && a.championKey && !a.hover)
  const bestPartners = lockedPartner ? [] : topPicks(myTeam?.byLane[other], avg, skip, true, 4)
  // Bans: quem da rota do parceiro inimigo mais te atrapalha, enquanto ele não escolheu.
  const threats = enemyOtherLane ? [] : topPicks(vsOther?.vs, avg, skip, false, 3)

  const score = botLaneScore(lines)
  return {
    role,
    me: myKey,
    partner,
    enemyAdc,
    enemySup,
    lines,
    score,
    verdict: classifyMatchup(score),
    tip: botLaneTip(lines, champs),
    bestPartners,
    threats,
  }
}
