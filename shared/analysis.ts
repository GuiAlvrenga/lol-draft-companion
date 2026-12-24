import type { MatchRecord, WeeklyGoal } from './types'

/** Análise escrita da partida: compara com a sua própria média e escolhe um foco. */

export interface AnalysisPoint {
  title: string
  detail: string
  /** O mesmo foco como meta da semana. */
  goal?: Pick<WeeklyGoal, 'id' | 'target'>
}

export interface MatchAnalysis {
  summary: string
  good: AnalysisPoint[]
  bad: AnalysisPoint[]
  focus: AnalysisPoint | null
}

type Fact = AnalysisPoint & { id: 'cs' | 'deaths' | 'lane' | 'swing' | 'kda'; phrase: string; weight: number }

export const csPerMin = (h: MatchRecord) => (h.durationSec ? h.cs / (h.durationSec / 60) : 0)
export const kdaOf = (h: MatchRecord) => (h.deaths ? (h.kills + h.assists) / h.deaths : h.kills + h.assists)

/** Média das outras partidas: do mesmo campeão se houver 3+, senão de todas (mesmo modo). */
export function baseline(rec: MatchRecord, history: MatchRecord[]): { list: MatchRecord[]; label: string } {
  const others = history.filter((h) => h.at !== rec.at && (h.mode ?? 'SR') === (rec.mode ?? 'SR'))
  const same = others.filter((h) => h.championKey === rec.championKey)
  return same.length >= 3 ? { list: same, label: 'sua média no campeão' } : { list: others, label: 'sua média' }
}

export function avgOf(list: MatchRecord[], f: (h: MatchRecord) => number | null | undefined): number | null {
  const vals = list.map(f).filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null
}

const n1 = (v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const gold = (v: number) => Math.abs(Math.round(v)).toLocaleString('pt-BR')
const deathsText = (n: number) => (n === 1 ? '1 morte' : `${n} mortes`)

export function analyzeMatch(rec: MatchRecord, history: MatchRecord[], opts: { enemyName: string | null; csTarget: number }): MatchAnalysis | null {
  const base = baseline(rec, history).list
  const sr = (rec.mode ?? 'SR') === 'SR'
  const enemy = opts.enemyName ?? 'o oponente'
  const good: Fact[] = []
  const bad: Fact[] = []

  // CS não mede suporte.
  if (sr && rec.lane !== 'UTILITY') {
    const cpm = csPerMin(rec)
    const mean = avgOf(base, csPerMin)
    const ref = mean ?? opts.csTarget
    const detail = mean !== null ? `sua média é ${n1(mean)}` : `sua meta é ${n1(opts.csTarget)}`
    const than = mean !== null ? 'da sua média' : 'da sua meta'
    if (cpm >= ref + 0.4) good.push({ id: 'cs', title: `${n1(cpm)} CS/min`, detail, phrase: `farmou acima ${than}`, weight: cpm - ref })
    else if (cpm <= ref - 0.4) bad.push({ id: 'cs', title: `${n1(cpm)} CS/min`, detail, phrase: `farmou abaixo ${than}`, weight: ref - cpm })
  }

  if (sr && typeof rec.deaths10 === 'number') {
    const mean = avgOf(base, (h) => h.deaths10)
    const detail = mean !== null ? `sua média é ${n1(mean)}` : 'primeira partida com esse dado'
    if (rec.deaths10 === 0) good.push({ id: 'deaths', title: 'Nenhuma morte até 10 min', detail, phrase: 'não morreu nos primeiros 10 min', weight: 0.8 })
    else if (rec.deaths10 >= 2 && rec.deaths10 >= (mean ?? 1) + 0.8)
      bad.push({ id: 'deaths', title: `${deathsText(rec.deaths10)} até 10 min`, detail, phrase: `morreu ${rec.deaths10} vezes antes dos 10 min`, weight: rec.deaths10 })
  }

  const g10 = rec.goldDiff10
  const end = rec.goldDiff
  if (sr && typeof g10 === 'number') {
    if (g10 >= 300) good.push({ id: 'lane', title: `Na frente de ${enemy} aos 10 min`, detail: `${gold(g10)} de ouro em itens`, phrase: `abriu ${gold(g10)} de ouro na lane`, weight: g10 / 500 })
    else if (g10 <= -300) bad.push({ id: 'lane', title: `Atrás de ${enemy} aos 10 min`, detail: `${gold(g10)} de ouro em itens`, phrase: `ficou ${gold(g10)} de ouro atrás na lane`, weight: -g10 / 500 })
    if (typeof end === 'number') {
      const signed = (v: number) => `${v < 0 ? '−' : '+'}${gold(v)}`
      if (g10 <= -300 && end - g10 >= 500) good.push({ id: 'swing', title: 'Voltou no jogo', detail: `de ${signed(g10)} para ${signed(end)} de ouro no fim`, phrase: 'recuperou ouro depois da lane', weight: (end - g10) / 800 })
      if (g10 >= 300 && end - g10 <= -800) bad.push({ id: 'swing', title: 'Perdeu a vantagem', detail: `de ${signed(g10)} para ${signed(end)} de ouro no fim`, phrase: 'perdeu a vantagem que tinha na lane', weight: (g10 - end) / 800 })
    }
  }

  const kda = kdaOf(rec)
  const kdaMean = base.length >= 3 ? avgOf(base, kdaOf) : null
  if (kdaMean !== null) {
    const f = { id: 'kda' as const, title: `KDA ${n1(kda)}`, detail: `sua média é ${n1(kdaMean)}` }
    if (kda >= kdaMean * 1.35 && kda >= 2.5) good.push({ ...f, phrase: 'teve um KDA acima do normal', weight: 0.7 })
    else if (kda <= kdaMean * 0.6) bad.push({ ...f, phrase: 'teve um KDA abaixo do normal', weight: 0.7 })
  }

  if (!good.length && !bad.length) return sr && base.length ? { summary: 'Partida dentro da sua média, sem nada muito acima ou abaixo.', good: [], bad: [], focus: null } : null

  const byWeight = (a: Fact, b: Fact) => b.weight - a.weight
  good.sort(byWeight)
  bad.sort(byWeight)
  return {
    summary: summarize(rec, good, bad),
    good: good.slice(0, 3).map(strip),
    bad: bad.slice(0, 3).map(strip),
    focus: focusFor(rec, bad, history, opts.csTarget),
  }
}

const strip = ({ title, detail }: Fact): AnalysisPoint => ({ title, detail })

function summarize(rec: MatchRecord, good: Fact[], bad: Fact[]): string {
  const g = good[0]?.phrase
  const b = bad.slice(0, 2).map((f) => f.phrase).join(' e ')
  let text = g && b ? `Você ${g}, mas ${b}.` : g ? `Você ${good.slice(0, 2).map((f) => f.phrase).join(' e ')}.` : `Você ${b}.`
  const lane = bad.some((f) => f.id === 'lane')
  const back = good.some((f) => f.id === 'swing')
  if (rec.win === false && lane && !back) text += ' A lane pesou no resultado.'
  else if (rec.win && lane) text += ' Mesmo assim, deu para vencer.'
  return text
}

/** Quanto você ganha quando cumpre o alvo; só aparece com amostra e se fizer diferença. */
function whenMet(history: MatchRecord[], known: (h: MatchRecord) => boolean, met: (h: MatchRecord) => boolean): string | null {
  const list = history.filter((h) => (h.mode ?? 'SR') === 'SR' && h.win !== null && known(h))
  const yes = list.filter(met)
  const no = list.filter((h) => !met(h))
  if (yes.length < 5 || no.length < 3) return null
  const wr = (l: MatchRecord[]) => l.filter((h) => h.win).length / l.length
  return wr(yes) > wr(no) ? `quando você consegue, ganha ${Math.round(wr(yes) * 100)}% dos jogos` : null
}

function focusFor(rec: MatchRecord, bad: Fact[], history: MatchRecord[], csTarget: number): AnalysisPoint | null {
  const ids = new Set(bad.map((f) => f.id))
  if (ids.has('deaths'))
    return {
      goal: { id: 'deaths10', target: 1 },
      title: 'No máximo 1 morte até os 10 min',
      detail: whenMet(history, (h) => typeof h.deaths10 === 'number', (h) => h.deaths10! <= 1) ?? 'jogue a lane mais recuado quando não souber onde está o jungler',
    }
  if (ids.has('swing')) return { goal: { id: 'lead', target: 0 }, title: 'Segurar a vantagem depois da lane', detail: 'com ouro na frente, lute junto do time e perto dos objetivos' }
  if (ids.has('lane')) return { goal: { id: 'lane', target: -299 }, title: 'Sair da lane empatado', detail: 'farme primeiro e evite trocas longas até o seu primeiro item' }
  if (ids.has('cs')) {
    const t = Math.min(csTarget, Math.ceil((csPerMin(rec) + 0.5) * 2) / 2)
    return {
      goal: { id: 'cs', target: t },
      title: `Chegar a ${n1(t)} CS/min`,
      detail: whenMet(history, (h) => h.lane !== 'UTILITY', (h) => csPerMin(h) >= t) ?? `são uns ${Math.max(5, Math.round((t - csPerMin(rec)) * 10))} de CS a mais a cada 10 min`,
    }
  }
  if (ids.has('kda')) return { goal: { id: 'deaths', target: Math.max(1, Math.min(rec.deaths - 1, Math.round(avgOf(baseline(rec, history).list, (h) => h.deaths) ?? 4))) }, title: 'Morrer menos nas lutas', detail: 'espere o inimigo gastar o controle antes de entrar' }
  return null
}
