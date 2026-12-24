import type { StackNow } from './types'

/**
 * Metas de acúmulo por campeão (id do Data Dragon).
 *
 * O jogo não informa os acúmulos para apps de fora, então o app mostra a meta
 * para o minuto atual e você compara com o número do seu buff. Os marcos de
 * mecânica (ex.: Smolder 25/125/225) vêm da wiki oficial; o ritmo por minuto é
 * referência aproximada de quem está bem na partida e dá para ajustar cada um
 * nas Configurações.
 */
export interface StackDef {
  id: string
  name: string
  /** "acúmulos", "almas", "marcas"... */
  unit: string
  /** Meta aos 10, 15, 20 e 30 minutos. */
  defaults: [number, number, number, number]
  milestones: { value: number; label: string }[]
  /** Como ganha acúmulos. */
  howTo: string
  /** De onde veio o ritmo. */
  source: string
}

export const STACK_MINUTES = [10, 15, 20, 30] as const

export const STACK_DEFS: StackDef[] = [
  {
    id: 'Smolder',
    name: 'Smolder',
    unit: 'acúmulos',
    defaults: [95, 160, 235, 350],
    milestones: [
      { value: 25, label: 'o Q explode em área' },
      { value: 125, label: 'o Q solta mais projéteis' },
      { value: 225, label: 'o Q queima e executa abaixo de 6,5% da vida' },
    ],
    howTo: '+1 por habilidade que acerta campeão e por abate com o Q (2 se o alvo morre na queimadura).',
    source: 'Marcos: wiki oficial do LoL. Ritmo de quem joga bem (~10 por minuto): 125 por volta dos 12–13 min e 225 entre 18 e 20 min (guia do MOBAFire).',
  },
  {
    id: 'Senna',
    name: 'Senna',
    unit: 'almas',
    defaults: [45, 75, 105, 160],
    milestones: [
      { value: 20, label: 'mais alcance' },
      { value: 40, label: 'mais alcance' },
      { value: 60, label: 'mais alcance (bom para luta)' },
      { value: 80, label: 'mais alcance' },
      { value: 100, label: 'mais alcance' },
    ],
    howTo: 'Ataque as almas que caem dos inimigos e de campeões marcados.',
    source: 'Ritmo de quem joga bem: comunidade r/sennamains (80 aos 20 é a média, 100+ é bom) e calculadora de almas do lolmode.',
  },
  {
    id: 'Nasus',
    name: 'Nasus',
    unit: 'acúmulos',
    defaults: [180, 320, 460, 750],
    milestones: [],
    howTo: 'Abates com o Q: 4 por tropa e 10 por tropa grande, monstro grande ou campeão.',
    source: 'Ritmo de quem joga bem: aproximado, pelos valores do Q no patch atual (wiki oficial).',
  },
  {
    id: 'Veigar',
    name: 'Veigar',
    unit: 'acúmulos',
    defaults: [80, 130, 180, 320],
    milestones: [],
    howTo: 'Habilidade que acerta campeão e abates com o Q; participações em abate dão mais.',
    source: 'Ritmo de quem joga bem: ~10 por minuto, 60–70 aos 10 min (r/VeigarMains) e 100–150 de AP dos acúmulos aos 20 (dodge.gg).',
  },
  {
    id: 'Kindred',
    name: 'Kindred',
    unit: 'marcas',
    defaults: [3, 4, 6, 8],
    milestones: [{ value: 4, label: 'mais alcance de ataque' }],
    howTo: 'Pegue as marcas de monstros e de campeões marcados.',
    source: 'Ritmo: referência aproximada.',
  },
  {
    id: 'Bard',
    name: 'Bard',
    unit: 'sinos',
    defaults: [6, 10, 14, 22],
    milestones: [{ value: 5, label: 'o Meep passa a dar lentidão em área' }],
    howTo: 'Recolha os sinos que aparecem pelo mapa.',
    source: 'Ritmo: referência aproximada.',
  },
  {
    id: 'Thresh',
    name: 'Thresh',
    unit: 'almas',
    defaults: [15, 25, 35, 55],
    milestones: [],
    howTo: 'Recolha as almas que caem perto de você (dão armadura e poder de habilidade).',
    source: 'Ritmo: referência aproximada.',
  },
  {
    id: 'AurelionSol',
    name: 'Aurelion Sol',
    unit: 'poeira',
    defaults: [40, 70, 100, 160],
    milestones: [],
    howTo: 'Dano em campeões com habilidades e abates com o E.',
    source: 'Ritmo: referência aproximada.',
  },
  {
    id: 'Swain',
    name: 'Swain',
    unit: 'fragmentos',
    defaults: [10, 16, 22, 35],
    milestones: [],
    howTo: 'Puxe os fragmentos de alma de campeões com o passivo.',
    source: 'Ritmo: referência aproximada.',
  },
  {
    id: 'Chogath',
    name: "Cho'Gath",
    unit: 'banquetes',
    defaults: [1, 2, 3, 6],
    milestones: [],
    howTo: 'Abates com o R em campeões e monstros épicos.',
    source: 'Ritmo: referência aproximada.',
  },
]

const BY_ID = new Map(STACK_DEFS.map((d) => [d.id, d]))

export function stackDef(championId: string | null | undefined): StackDef | null {
  return (championId && BY_ID.get(championId)) || null
}

/** Metas (10/15/20/30 min) com o que você ajustou nas Configurações. */
export function stackTargets(def: StackDef, overrides?: Record<string, number[]>): number[] {
  const o = overrides?.[def.id]
  return Array.isArray(o) && o.length === 4 ? o : [...def.defaults]
}

function points(t: number[]): [number, number][] {
  return [[0, 0], ...STACK_MINUTES.map((m, i) => [m, t[i]] as [number, number])]
}

/** Meta para um minuto (linha reta entre os pontos; depois dos 30 segue o ritmo dos 20 aos 30). */
export function targetAt(t: number[], minute: number): number {
  const p = points(t)
  if (minute <= 0) return 0
  for (let i = 1; i < p.length; i++) {
    const [m0, v0] = p[i - 1]
    const [m1, v1] = p[i]
    if (minute <= m1) return v0 + ((v1 - v0) * (minute - m0)) / (m1 - m0)
  }
  const [m0, v0] = p[p.length - 2]
  const [m1, v1] = p[p.length - 1]
  return v1 + ((v1 - v0) / (m1 - m0)) * (minute - m1)
}

/** Em que minuto a meta chega a `value` (null se nunca chega). */
export function minuteFor(t: number[], value: number): number | null {
  if (value <= 0) return 0
  const p = points(t)
  for (let i = 1; i < p.length; i++) {
    const [m0, v0] = p[i - 1]
    const [m1, v1] = p[i]
    if (value <= v1 && v1 > v0) return m0 + ((value - v0) * (m1 - m0)) / (v1 - v0)
  }
  const [m0, v0] = p[p.length - 2]
  const [m1, v1] = p[p.length - 1]
  const slope = (v1 - v0) / (m1 - m0)
  return slope > 0 ? m1 + (value - v1) / slope : null
}

/** O que mostrar agora no overlay. */
export function stackNow(championId: string | null | undefined, gameTimeSec: number, overrides?: Record<string, number[]>): StackNow | null {
  const def = stackDef(championId)
  if (!def) return null
  const t = stackTargets(def, overrides)
  const minute = Math.max(0, gameTimeSec / 60)
  const target = Math.round(targetAt(t, minute))
  const ms = def.milestones.find((m) => m.value > target) ?? null
  return {
    championId: def.id,
    label: def.unit,
    target,
    minute,
    next: ms ? { value: ms.value, label: ms.label, etaMin: minuteFor(t, ms.value) } : null,
  }
}

export function formatMinute(min: number | null): string {
  if (min === null || !Number.isFinite(min)) return '—'
  const total = Math.round(min * 60)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}
