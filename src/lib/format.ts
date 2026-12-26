import { LANES, type Lane, type MatchupVerdict } from '../../shared/types'

export const laneLabel: Record<Lane, string> = Object.fromEntries(LANES.map((l) => [l.id, l.label])) as Record<Lane, string>

export const laneLong: Record<Lane, string> = { TOP: 'Top', JUNGLE: 'Jungle', MIDDLE: 'Mid', BOTTOM: 'ADC', UTILITY: 'Suporte' }

/** Número com vírgula, como no resto do app: 53.6 -> "53,6". */
export function dec(v: number, digits = 1): string {
  return v.toFixed(digits).replace('.', ',')
}

/** Nota em letra para o componente "Comp" (0-100). */
export function grade(v: number | null): string {
  if (v === null) return '—'
  if (v >= 75) return 'S'
  if (v >= 62) return 'A'
  if (v >= 48) return 'B'
  if (v >= 36) return 'C'
  return 'D'
}

export function signed(v: number | null, digits = 1): string {
  if (v === null) return '—'
  return `${v > 0 ? '+' : ''}${dec(v, digits)}%`
}

export function pct(v: number | null): string {
  return v === null ? '—' : `${dec(v)}%`
}

/** "da Syndra" / "do Azir": a spec usa o artigo antes do nome do campeão. */
const FEMININE = new Set([
  'Ahri', 'Akali', 'Anivia', 'Annie', 'Ashe', 'Aurora', 'Bel\'Veth', 'Briar', 'Caitlyn', 'Camille', 'Cassiopeia', 'Diana', 'Elise', 'Evelynn',
  'Fiora', 'Gwen', 'Illaoi', 'Irelia', 'Janna', 'Jinx', 'Kai\'Sa', 'Kalista', 'Karma', 'Katarina', 'Kayle', 'Kindred', 'LeBlanc', 'Leona',
  'Lillia', 'Lissandra', 'Lulu', 'Lux', 'Mel', 'Miss Fortune', 'Morgana', 'Naafiri', 'Nami', 'Neeko', 'Nidalee', 'Nilah', 'Orianna',
  'Poppy', 'Qiyana', 'Quinn', 'Rell', 'Renata Glasc', 'Riven', 'Samira', 'Sejuani', 'Senna', 'Seraphine', 'Shyvana', 'Sivir', 'Sona',
  'Soraka', 'Syndra', 'Taliyah', 'Tristana', 'Vayne', 'Vex', 'Vi', 'Xayah', 'Yuumi', 'Zeri', 'Zoe', 'Zyra', 'Ambessa', 'Yunara', 'Lillia',
])

export function deName(name: string): string {
  return `${FEMININE.has(name) ? 'da' : 'do'} ${name}`
}

export function verdictLabel(verdict: MatchupVerdict, allyName: string | null, enemyName: string | null): string {
  if (verdict === 'ALLY') return `Matchup ${deName(allyName ?? 'aliado')}`
  if (verdict === 'ENEMY') return `Matchup ${deName(enemyName ?? 'inimigo')}`
  if (verdict === 'SKILL') return 'Skill Matchup'
  return 'Sem dados'
}

export const verdictTone: Record<MatchupVerdict, 'positive' | 'gold' | 'negative' | 'neutral'> = {
  ALLY: 'positive',
  SKILL: 'gold',
  ENEMY: 'negative',
  UNKNOWN: 'neutral',
}

/** 754 -> "12:34". */
export function clock(sec: number): string {
  const s = Math.max(0, Math.round(sec))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
