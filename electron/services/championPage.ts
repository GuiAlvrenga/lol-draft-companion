import { stackDef, stackTargets, targetAt } from '../../shared/stackTargets'
import type { ChampionPage, Lane, MatchRecord, PageAdcRow, PageInsight, PageMatchupRow, StaticData } from '../../shared/types'
import { normalizeWr, type CounterEntry, type CounterTable, type LolaOverview, type TeamTable } from './providers/matchupStats'

/**
 * Página do campeão no Hub: os seus números (partidas registradas pelo app e
 * lidas do cliente) comparados com a média do campeão no elo (Lolalytics).
 * Tudo aqui é função pura para dar para testar.
 */

export interface PageInput {
  championKey: string
  championId: string
  lane: Lane | null
  /** Rotas da pool (aparecem como abas). */
  poolLanes: Lane[]
  /** Rotas em que o campeão é jogado no elo (também viram abas). */
  eloLanes?: Lane[]
  /** Rota de baixo: quem conta como ADC. Todos entram na lista, mesmo com poucos jogos. */
  adcKeys?: Set<string>
  /** Todas as suas partidas (registradas + lidas do cliente). */
  matches: MatchRecord[]
  overview: LolaOverview | null
  /** Contra a mesma rota. */
  counters: CounterTable | null
  team: TeamTable | null
  sd: StaticData | null
  csTarget: number
  stackOverrides?: Record<string, number[]>
  /** Nome de cada campeão pela chave, para as frases. */
  names: Record<string, string>
}

/** Faixas de duração do Lolalytics (1 = até 15 min … 7 = 40+) agrupadas como na sua tabela. */
const DURATIONS: { label: string; short: string; maxMin: number; buckets: string[] }[] = [
  { label: 'até 25 min', short: 'curtas', maxMin: 25, buckets: ['1', '2', '3'] },
  { label: '25–35 min', short: 'médias', maxMin: 35, buckets: ['4', '5'] },
  { label: '35+ min', short: 'longas', maxMin: Infinity, buckets: ['6', '7'] },
]
const BUCKET_MID: Record<string, number> = { '1': 13, '2': 17.5, '3': 22.5, '4': 27.5, '5': 32.5, '6': 37.5, '7': 43 }

/** Abaixo disso a página avisa "poucos jogos" em vez de tirar conclusão. */
export const PAGE_MIN_GAMES = 5
/** Matchups boas e ruins mostradas na página. */
const MATCHUPS_EACH = 5
/** Com menos jogos que isto o win rate é só sorte: não entra entre as piores nem as melhores. */
const MIN_EXTREME_GAMES = 50
/** Abaixo disso a linha do ADC avisa que são poucos jogos no elo. */
const FEW_ELO_GAMES = 150

const round1 = (n: number) => Math.round(n * 10) / 10

function avg(list: MatchRecord[], f: (m: MatchRecord) => number | null | undefined): number | null {
  const v = list.map(f).filter((x): x is number => typeof x === 'number' && Number.isFinite(x))
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null
}

function kdaOf(list: MatchRecord[]): number | null {
  if (!list.length) return null
  const k = list.reduce((a, m) => a + m.kills, 0)
  const d = list.reduce((a, m) => a + m.deaths, 0)
  const as = list.reduce((a, m) => a + m.assists, 0)
  return round1((k + as) / Math.max(1, d))
}

function csPerMin(list: MatchRecord[]): number | null {
  const min = list.reduce((a, m) => a + m.durationSec / 60, 0)
  return min > 0 ? round1(list.reduce((a, m) => a + m.cs, 0) / min) : null
}

const pctFmt = (n: number) => `${Math.round(n)}%`
const num = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })

/** Suas partidas com o campeão (Summoner's Rift; na rota pedida ou sem rota conhecida). */
export function championMatches(all: MatchRecord[], championKey: string, lane: Lane | null): MatchRecord[] {
  return all.filter((m) => m.championKey === championKey && (m.mode ?? 'SR') === 'SR' && m.win !== null && (!lane || !m.lane || m.lane === lane))
}

/** Rota mais jogada nas suas partidas com o campeão. */
export function mainLane(all: MatchRecord[], championKey: string): Lane | null {
  const count = new Map<Lane, number>()
  for (const m of all) if (m.championKey === championKey && m.lane) count.set(m.lane, (count.get(m.lane) ?? 0) + 1)
  return [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
}

function eloStats(ov: LolaOverview | null): ChampionPage['elo'] {
  if (!ov) return null
  const s = ov.stats
  let games = 0
  let minutes = 0
  for (const [k, t] of Object.entries(ov.time)) {
    games += t.games
    minutes += t.games * (BUCKET_MID[k] ?? 28)
  }
  const dur = games ? minutes / games : null
  const cs = (s.minions ?? 0) + (s.jungleCS ?? 0)
  return {
    wr: ov.wr ? round1(normalizeWr(ov.wr, ov.avgWr)) : null,
    kda: s.deaths ? round1(((s.kills ?? 0) + (s.assists ?? 0)) / s.deaths) : null,
    csPerMin: dur && cs ? round1(cs / dur) : null,
    deaths: s.deaths ? round1(s.deaths) : null,
    games: ov.n,
  }
}

function personalVs(list: MatchRecord[], pick: (m: MatchRecord) => string | null | undefined, key: string) {
  const g = list.filter((m) => pick(m) === key)
  return { myGames: g.length, myWins: g.filter((m) => m.win).length }
}

function rows(table: Record<string, CounterEntry> | undefined, avgWr: number, list: MatchRecord[], pick: (m: MatchRecord) => string | null | undefined, all = false): PageMatchupRow[] {
  if (!table) return []
  const entries = Object.entries(table)
  const total = entries.reduce((a, [, e]) => a + e.n, 0)
  const min = all ? 1 : Math.max(150, total * 0.004)
  return entries
    .filter(([, e]) => e.n >= min)
    .map(([key, e]) => ({ championKey: key, wr: round1(normalizeWr(e.vsWr, avgWr)), n: e.n, ...personalVs(list, pick, key) }))
}

/**
 * As 5 piores e as 5 melhores matchups. Campeão muito forte (ou muito fraco) também
 * mostra 5 de cada, e campeão pouco jogado usa os oponentes mais comuns dele.
 */
export function extremes(solid: PageMatchupRow[], everyone: PageMatchupRow[]): { worst: PageMatchupRow[]; best: PageMatchupRow[] } {
  const want = MATCHUPS_EACH * 2
  const list = solid.length >= want ? solid : everyone.filter((r) => r.n >= MIN_EXTREME_GAMES).sort((a, b) => b.n - a.n).slice(0, Math.max(want, solid.length))
  const sorted = [...list].sort((a, b) => a.wr! - b.wr!)
  const bad = Math.min(MATCHUPS_EACH, Math.ceil(sorted.length / 2))
  const good = Math.min(MATCHUPS_EACH, sorted.length - bad)
  return { worst: sorted.slice(0, bad), best: good ? sorted.slice(-good).reverse() : [] }
}

function durationRows(list: MatchRecord[], ov: LolaOverview | null): ChampionPage['durations'] {
  let min = 0
  return DURATIONS.map((d) => {
    const lo = min
    min = d.maxMin
    const g = list.filter((m) => m.durationSec / 60 >= lo && m.durationSec / 60 < d.maxMin)
    let games = 0
    let wins = 0
    for (const b of d.buckets) {
      games += ov?.time[b]?.games ?? 0
      wins += ov?.time[b]?.wins ?? 0
    }
    const eloWr = ov && games >= 100 ? round1(normalizeWr((wins / games) * 100, ov.avgWr)) : null
    return { label: d.label, games: g.length, wins: g.filter((m) => m.win).length, eloWr }
  })
}

function legendary(id: number, sd: StaticData | null): boolean {
  const it = sd?.items[String(id)]
  return !!it && it.gold >= 2200 && !it.tags.includes('Boots') && !it.tags.includes('Consumable')
}

/** Suas builds: as 2 combinações de itens completos mais comuns (pelo menos 2 jogos). */
function myBuilds(list: MatchRecord[], sd: StaticData | null): ChampionPage['builds'] {
  const withItems = list.filter((m) => Array.isArray(m.items) && m.items.length)
  const freq = new Map<number, number>()
  for (const m of withItems) for (const id of new Set(m.items!.filter((i) => legendary(i, sd)))) freq.set(id, (freq.get(id) ?? 0) + 1)
  const rank = (id: number) => freq.get(id) ?? 0
  const groups = new Map<string, { items: number[]; games: number; wins: number }>()
  for (const m of withItems) {
    const core = [...new Set(m.items!.filter((i) => legendary(i, sd)))].sort((a, b) => rank(b) - rank(a) || a - b).slice(0, 3)
    if (core.length < 2) continue
    const key = [...core].sort((a, b) => a - b).join('_')
    const g = groups.get(key) ?? { items: core, games: 0, wins: 0 }
    g.games++
    if (m.win) g.wins++
    groups.set(key, g)
  }
  return [...groups.values()]
    .filter((g) => g.games >= 2)
    .sort((a, b) => b.games - a.games)
    .slice(0, 2)
    .map((g, i) => ({ label: i === 0 ? 'Sua build' : 'Sua 2ª build', items: g.items, games: g.games, wins: g.wins, wr: round1((g.wins / g.games) * 100), source: 'mine' as const }))
}

function eloBuilds(ov: LolaOverview | null): ChampionPage['builds'] {
  if (!ov) return []
  const out: ChampionPage['builds'] = []
  const add = (label: string, c: LolaOverview['core']) => {
    if (c && c.set.length && !out.some((b) => b.items.join() === c.set.join()))
      out.push({ label, items: c.set, games: c.n, wins: Math.round((c.n * c.wr) / 100), wr: round1(normalizeWr(c.wr, ov.avgWr)), source: 'elo' })
  }
  add('Mais jogada no elo', ov.core)
  add('Maior WR no elo', ov.winCore)
  return out
}

/** Componentes da build core, do mais caro ao mais barato (o que dá para comprar com o ouro da volta). */
export function coreShopping(core: number[], sd: StaticData | null): ChampionPage['shopping'] {
  if (!sd) return []
  const out: ChampionPage['shopping'] = []
  const seen = new Set<number>()
  const walk = (id: number, forItem: number) => {
    for (const c of sd.items[String(id)]?.from ?? []) {
      if (!seen.has(c) && sd.items[String(c)]) {
        seen.add(c)
        out.push({ gold: sd.items[String(c)].gold, itemId: c, forItem })
      }
      walk(c, forItem)
    }
  }
  for (const id of core.slice(0, 2)) walk(id, id)
  return out.sort((a, b) => b.gold - a.gold).slice(0, 6)
}

function enemyTip(wr: number | null, fewGames: boolean, rangeDiff: number | null): string {
  const parts: string[] = []
  if (wr === null) parts.push('Sem jogos suficientes no elo')
  else if (fewGames) parts.push('Poucos jogos no elo, o número ainda varia')
  else if (wr >= 52) parts.push('Você ganha: force trocas cedo')
  else if (wr <= 48) parts.push('Matchup difícil: jogue seguro e farme')
  else parts.push('Equilibrado: quem farmar melhor ganha')
  if (rangeDiff !== null && rangeDiff > 0) parts.push(`Tem ${rangeDiff} a mais de alcance, não fique parado no alcance dele`)
  else if (rangeDiff !== null && rangeDiff < 0) parts.push(`Você tem ${-rangeDiff} a mais de alcance, cutuque de longe`)
  return `${parts.join('. ')}.`
}

function insights(p: {
  list: MatchRecord[]
  others: MatchRecord[]
  mine: ChampionPage['mine']
  elo: ChampionPage['elo']
  durations: ChampionPage['durations']
  csTarget: number
  counters: PageMatchupRow[]
  names: Record<string, string>
}): { weaknesses: PageInsight[]; strengths: PageInsight[] } {
  // Peso: o que mais ajuda a jogar melhor aparece primeiro (máx. 4 de cada).
  type Ranked = PageInsight & { w: number }
  const bad: Ranked[] = []
  const good: Ranked[] = []
  let w = 0
  const { mine, elo } = p
  if (mine.games < PAGE_MIN_GAMES) return { weaknesses: [], strengths: [] }

  w = 3
  const otherDeaths10 = avg(p.others, (m) => m.deaths10)
  if (mine.deaths10 !== null) {
    const ref = otherDeaths10 !== null ? ` (sua média com outros campeões: ${num(round1(otherDeaths10))})` : ''
    if (mine.deaths10 >= 1.5 || (otherDeaths10 !== null && mine.deaths10 >= otherDeaths10 + 0.5))
      bad.push({ w, tone: 'bad', text: `Você morre ${num(mine.deaths10)} vezes antes dos 10 min${ref}.` })
    else if (mine.deaths10 <= 0.7) good.push({ w, tone: 'good', text: `Lane segura: só ${num(mine.deaths10)} mortes antes dos 10 min.` })
  }
  w = 2
  const goal10 = p.csTarget * 10
  if (mine.cs10 !== null) {
    if (mine.cs10 <= goal10 - 5) bad.push({ w, tone: 'bad', text: `CS aos 10 em ${Math.round(mine.cs10)}, ${Math.round(goal10 - mine.cs10)} abaixo da sua meta (${goal10}).` })
    else if (mine.cs10 >= goal10) good.push({ w, tone: 'good', text: `CS aos 10 em ${Math.round(mine.cs10)}, acima da sua meta (${goal10}).` })
  }
  if (mine.csPerMin !== null && elo?.csPerMin) {
    const d = round1(mine.csPerMin - elo.csPerMin)
    if (d <= -0.5) bad.push({ w, tone: 'bad', text: `CS/min ${num(mine.csPerMin)}, ${num(-d)} abaixo da média do elo (${num(elo.csPerMin)}).` })
    else if (d >= 0.3) good.push({ w, tone: 'good', text: `CS/min ${num(mine.csPerMin)}, acima da média do elo (${num(elo.csPerMin)}).` })
  }
  if (mine.kda !== null && elo?.kda) {
    if (mine.kda <= elo.kda * 0.85) bad.push({ w, tone: 'bad', text: `KDA ${num(mine.kda)}, abaixo da média do elo (${num(elo.kda)}).` })
    else if (mine.kda >= elo.kda * 1.15) good.push({ w, tone: 'good', text: `KDA ${num(mine.kda)}, acima da média do elo (${num(elo.kda)}).` })
  }
  w = 1
  if (mine.deaths !== null && elo?.deaths) {
    if (mine.deaths >= elo.deaths + 1) bad.push({ w, tone: 'bad', text: `${num(mine.deaths)} mortes por partida (média do elo: ${num(elo.deaths)}).` })
    else if (mine.deaths <= elo.deaths - 1) good.push({ w, tone: 'good', text: `Morre pouco: ${num(mine.deaths)} por partida (média do elo: ${num(elo.deaths)}).` })
  }
  w = 3
  if (mine.goldDiff10 !== null) {
    if (mine.goldDiff10 <= -300) bad.push({ w, tone: 'bad', text: `Chega aos 10 min com ${Math.round(-mine.goldDiff10)} de ouro em itens atrás do oponente.` })
    else if (mine.goldDiff10 >= 300) good.push({ w, tone: 'good', text: `Chega aos 10 min com ${Math.round(mine.goldDiff10)} de ouro em itens na frente do oponente.` })
  }
  for (const d of p.durations) {
    if (d.games < 4) continue
    const wr = (d.wins / d.games) * 100
    if (wr <= 40) bad.push({ w, tone: 'bad', text: `WR de ${pctFmt(wr)} em partidas de ${d.label} (${d.games} jogos).` })
    else if (wr >= 60) good.push({ w, tone: 'good', text: `${pctFmt(wr)} de vitória em partidas de ${d.label} (${d.games} jogos).` })
  }
  w = 1
  if (mine.wr !== null && elo?.wr && mine.games >= 8) {
    if (mine.wr >= elo.wr + 5) good.push({ w, tone: 'good', text: `WR ${num(round1(mine.wr))}%, acima do elo (${num(elo.wr)}%).` })
    else if (mine.wr <= elo.wr - 5) bad.push({ w, tone: 'bad', text: `WR ${num(round1(mine.wr))}%, abaixo do elo (${num(elo.wr)}%).` })
  }
  w = 3
  // Matchups em que você perde muito, mesmo que no elo não sejam ruins.
  const byEnemy = new Map<string, { g: number; w: number }>()
  for (const m of p.list) if (m.enemyKey) {
    const e = byEnemy.get(m.enemyKey) ?? { g: 0, w: 0 }
    e.g++
    if (m.win) e.w++
    byEnemy.set(m.enemyKey, e)
  }
  const worst = [...byEnemy.entries()].filter(([, e]) => e.g >= 3 && e.w / e.g <= 0.34).sort((a, b) => a[1].w / a[1].g - b[1].w / b[1].g)[0]
  if (worst) bad.push({ w, tone: 'bad', text: `Contra ${p.names[worst[0]] ?? 'um campeão'} você tem ${worst[1].w}V ${worst[1].g - worst[1].w}D.` })
  const best = [...byEnemy.entries()].filter(([, e]) => e.g >= 3 && e.w / e.g >= 0.75).sort((a, b) => b[1].w / b[1].g - a[1].w / a[1].g)[0]
  if (best) good.push({ w, tone: 'good', text: `Contra ${p.names[best[0]] ?? 'um campeão'} você tem ${best[1].w}V ${best[1].g - best[1].w}D.` })
  const top = (list: Ranked[]): PageInsight[] => list.sort((a, b) => b.w - a.w).slice(0, 4).map(({ tone, text }) => ({ tone, text }))
  return { weaknesses: top(bad), strengths: top(good) }
}

export function buildChampionPage(i: PageInput): ChampionPage {
  const list = championMatches(i.matches, i.championKey, i.lane)
  const others = i.matches.filter((m) => m.championKey !== i.championKey && (m.mode ?? 'SR') === 'SR')
  const wins = list.filter((m) => m.win).length
  const at = (f: (m: MatchRecord) => number | null | undefined) => {
    const v = avg(list, f)
    return v === null ? null : round1(v)
  }
  const mine: ChampionPage['mine'] = {
    games: list.length,
    wins,
    wr: list.length ? round1((wins / list.length) * 100) : null,
    kda: kdaOf(list),
    csPerMin: csPerMin(list),
    deaths10: at((m) => m.deaths10),
    cs10: at((m) => m.cs10),
    goldDiff10: at((m) => m.goldDiff10),
    deaths: at((m) => m.deaths),
  }
  const elo = eloStats(i.overview)

  // Evolução: média móvel de 10 nas últimas 30 partidas (mais antiga primeiro).
  const recent = [...list].sort((a, b) => a.at - b.at).slice(-30)
  const evolution = recent.map((m, idx) => {
    const win = recent.slice(Math.max(0, idx - 9), idx + 1)
    return { at: m.at, win: !!m.win, wrRolling: round1((win.filter((x) => x.win).length / win.length) * 100), csPerMin: m.durationSec > 0 ? round1(m.cs / (m.durationSec / 60)) : null }
  })

  const durations = durationRows(list, i.overview)
  const [early, , late] = durations
  let durationTip: string | null = null
  if (early.games >= 3 && late.games >= 3) {
    const e = early.wins / early.games
    const l = late.wins / late.games
    // Só elogia a fase em que você ganha pelo menos metade: 25% no fim, mesmo melhor que 0% no começo, não é escalar bem.
    if (l - e >= 0.15 && l >= 0.5) durationTip = 'Você escala bem: segure o começo e jogue pelo fim.'
    else if (e - l >= 0.15 && e >= 0.5) durationTip = 'Você ganha mais em partidas curtas: pressione cedo e tente fechar o jogo.'
  }

  const avgWr = i.counters?.avgWr ?? i.overview?.avgWr ?? 50
  const vsRows = rows(i.counters?.vs, avgWr, list, (m) => m.enemyKey)
  const everyVs = rows(i.counters?.vs, avgWr, list, (m) => m.enemyKey, true)
  const { worst: counters, best: strongAgainst } = extremes(vsRows, everyVs)

  const synLane: Lane | null = !i.lane ? null : i.lane === 'BOTTOM' ? 'UTILITY' : i.lane === 'UTILITY' ? 'BOTTOM' : i.lane === 'JUNGLE' ? 'MIDDLE' : 'JUNGLE'
  const synRows = synLane ? rows(i.team?.byLane[synLane], avgWr, list, (m) => m.allyKey) : []
  const synergy = synLane && synRows.length ? { lane: synLane, rows: synRows.sort((a, b) => b.wr! - a.wr!).slice(0, 5) } : null

  // Ban: quanto a matchup é ruim, pesado por quanto o campeão aparece; o seu histórico ruim soma.
  const totalN = vsRows.reduce((a, r) => a + r.n, 0) || 1
  const banScore = (r: PageMatchupRow) => {
    const elo = Math.max(0, 50 - (r.wr ?? 50)) * Math.sqrt(r.n / totalN)
    const personal = r.myGames >= 2 ? Math.max(0, 0.5 - r.myWins / r.myGames) * 2 : 0
    return elo + personal
  }
  const bans = vsRows.filter((r) => banScore(r) > 0).sort((a, b) => banScore(b) - banScore(a)).slice(0, 3)

  let spikes: ChampionPage['spikes'] = null
  if (i.overview) {
    const ov = i.overview
    spikes = {
      durations: DURATIONS.map((d) => {
        let g = 0
        let w = 0
        for (const b of d.buckets) {
          g += ov.time[b]?.games ?? 0
          w += ov.time[b]?.wins ?? 0
        }
        return { label: d.label, wr: g >= 100 ? round1(normalizeWr((w / g) * 100, ov.avgWr)) : null }
      }),
      slots: [1, 2, 3]
        .map((slot) => ov.slots.find((s) => s.slot === slot))
        .filter((s): s is NonNullable<typeof s> => !!s)
        .map((s) => ({ slot: s.slot, id: s.id, wr: round1(normalizeWr(s.wr, ov.avgWr)), pr: round1(s.pr) })),
    }
  }

  const myRange = i.sd?.champStats?.[i.championKey]?.range ?? null
  let enemyAdcs: PageAdcRow[] = []
  if (i.lane === 'BOTTOM' && i.counters) {
    const adcs = i.adcKeys ?? new Set<string>()
    const solid = new Set(vsRows.map((r) => r.championKey))
    const found = new Set(everyVs.map((r) => r.championKey))
    // ADC que nem aparece na resposta do elo entra sem número, para a lista ficar completa.
    const missing = [...adcs].filter((k) => !found.has(k)).map((key): PageMatchupRow => ({ championKey: key, wr: null, n: 0, ...personalVs(list, (m) => m.enemyKey, key) }))
    enemyAdcs = [...everyVs.filter((r) => adcs.has(r.championKey) || solid.has(r.championKey)), ...missing]
      .filter((r) => r.championKey !== i.championKey)
      .sort((a, b) => b.n - a.n)
      .map((r) => {
        const range = i.sd?.champStats?.[r.championKey]?.range ?? null
        const rangeDiff = range !== null && myRange !== null ? range - myRange : null
        const fewGames = r.n < FEW_ELO_GAMES
        return { ...r, adc: adcs.has(r.championKey), fewGames, range, rangeDiff, tip: enemyTip(r.wr, fewGames, rangeDiff) }
      })
  }

  const def = stackDef(i.championId)
  const targets = def ? stackTargets(def, i.stackOverrides) : null
  const stackHistory = list
    .filter((m) => typeof m.stacks === 'number')
    .sort((a, b) => a.at - b.at)
    .map((m) => {
      const minutes = round1(m.durationSec / 60)
      return { at: m.at, minutes, stacks: m.stacks as number, target: targets ? Math.round(targetAt(targets, minutes)) : null }
    })

  const lanes = [...new Set([...i.poolLanes, ...(i.eloLanes ?? []), ...i.matches.filter((m) => m.championKey === i.championKey && m.lane).map((m) => m.lane as Lane)])]

  return {
    championKey: i.championKey,
    lane: i.lane,
    lanes,
    fewGames: list.length < PAGE_MIN_GAMES,
    mine,
    elo,
    evolution,
    durations,
    durationTip,
    ...insights({ list, others, mine, elo, durations, csTarget: i.csTarget, counters, names: i.names }),
    builds: [...myBuilds(list, i.sd), ...eloBuilds(i.overview)],
    counters,
    strongAgainst,
    synergy,
    bans,
    spikes,
    shopping: coreShopping(i.overview?.core?.set ?? [], i.sd),
    enemyAdcs,
    myRange,
    stackHistory,
  }
}
