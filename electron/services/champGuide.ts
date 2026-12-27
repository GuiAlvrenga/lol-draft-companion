import { APHELIOS_START, APHELIOS_WEAPONS, apheliosWeapon, KAISA_DEFAULT_REQ, kaisaOrder } from '../../shared/championGuides'
import { stackNow } from '../../shared/stackTargets'
import type { ChampBaseStats, EvolutionLine, EvolutionSkill, ItemStats, OverlayChampGuide, StaticData } from '../../shared/types'

/**
 * Conteúdo por campeão no overlay: evolução da Kai'Sa (pelos atributos que o
 * jogo informa), arma do Aphelios (se o jogo disser) e meta de acúmulos.
 */

export interface LiveChampStats {
  attackDamage?: number
  abilityPower?: number
  attackSpeed?: number
}

/** Atributo no nível (fórmula de crescimento da Riot). */
export function statAtLevel(base: number, perLevel: number, level: number): number {
  const n = Math.max(1, Math.min(18, level)) - 1
  return base + perLevel * n * (0.7025 + 0.0175 * n)
}

/** AD adicional, PdH e Vel. de Ataque adicional (%) a partir do que o jogo informa. */
export function bonusStats(stats: LiveChampStats, level: number, base: ChampBaseStats): { ad: number; ap: number; as: number } {
  const ad = Math.max(0, (stats.attackDamage ?? 0) - statAtLevel(base.ad, base.adPerLevel, level))
  const ap = Math.max(0, stats.abilityPower ?? 0)
  // A razão de Vel. de Ataque da Kai'Sa é igual à base, então o adicional sai direto da divisão.
  const as = base.as > 0 && stats.attackSpeed ? Math.max(0, (stats.attackSpeed / base.as - 1) * 100) : 0
  return { ad: Math.round(ad), ap: Math.round(ap), as: Math.round(as) }
}

const LINE: Record<EvolutionSkill, { label: string; unit: string; stat: 'ad' | 'ap' | 'as' }> = {
  Q: { label: 'AD adicional', unit: '', stat: 'ad' },
  W: { label: 'Poder de Habilidade', unit: '', stat: 'ap' },
  E: { label: 'Vel. de Ataque adicional', unit: '%', stat: 'as' },
}

/** Itens que dão o atributo: o mais barato que fecha e até 2 mais baratos que ainda não fecham. */
export function closers(stat: keyof ItemStats, missing: number, sd: StaticData): EvolutionLine['closers'] {
  const all = Object.entries(sd.items)
    .filter(([, it]) => it.sr !== false && it.gold > 0 && (it.stats?.[stat] ?? 0) > 0 && !it.tags.includes('Consumable'))
    .map(([id, it]) => ({ id: Number(id), gold: it.gold, gives: it.stats![stat]! }))
  // Um item por valor de atributo e preço (evita variações iguais).
  const uniq = [...new Map(all.map((x) => [`${x.gives}_${x.gold}`, x])).values()].sort((a, b) => a.gold - b.gold || b.gives - a.gives)
  const closer = uniq.find((x) => x.gives >= missing)
  const cheaper = uniq
    .filter((x) => x.gives < missing && (!closer || x.gold < closer.gold) && x.gold <= 1300)
    // Para cada preço, o que dá mais; mostra os 2 mais caros entre os baratos.
    .sort((a, b) => b.gold - a.gold)
  const picked: typeof uniq = []
  for (const x of cheaper) if (picked.length < 2 && !picked.some((p) => p.gives === x.gives)) picked.push(x)
  return [...picked.reverse(), ...(closer ? [closer] : [])].map((x) => ({ id: x.id, gives: x.gives, closes: x.gives >= missing }))
}

export function kaisaEvolution(a: {
  stats: LiveChampStats
  level: number
  base: ChampBaseStats
  req?: Partial<Record<EvolutionSkill, number | null>>
  sd: StaticData
  /** Build que você está seguindo: decide a ordem (AD ou AP). */
  coreItems: number[]
}): NonNullable<OverlayChampGuide['kaisa']> {
  const bonus = bonusStats(a.stats, a.level, a.base)
  const apCore = a.coreItems.some((id) => (a.sd.items[String(id)]?.stats?.ap ?? 0) >= 60)
  const style: 'AD' | 'AP' = apCore ? 'AP' : 'AD'
  const lines: EvolutionLine[] = (['Q', 'W', 'E'] as EvolutionSkill[]).map((skill) => {
    const def = LINE[skill]
    const need = a.req?.[skill] || KAISA_DEFAULT_REQ[skill]
    const have = bonus[def.stat]
    const done = have >= need
    return { skill, label: def.label, have, need, unit: def.unit, done, closers: done ? [] : closers(def.stat, need - have, a.sd) }
  })
  return { lines, order: kaisaOrder(style), style }
}

export function apheliosNow(q: { id?: string; displayName?: string; rawDisplayName?: string } | undefined): NonNullable<OverlayChampGuide['aphelios']> {
  const main = apheliosWeapon(q)
  const role = APHELIOS_WEAPONS.find((w) => w.name === main)?.role
  return {
    main,
    next: main ? null : APHELIOS_START.queue[0],
    tip: main && role ? `${main}: ${role}.` : `Começo: ${APHELIOS_START.main} na mão, ${APHELIOS_START.off} de reserva; fila ${APHELIOS_START.queue.join(' → ')}.`,
  }
}

export function champGuide(a: {
  championId: string | null
  championKey: string | null
  gameTime: number
  level: number
  stats?: LiveChampStats
  qAbility?: { id?: string; displayName?: string; rawDisplayName?: string }
  sd: StaticData | null
  coreItems: number[]
  kaisaReq?: Partial<Record<EvolutionSkill, number | null>>
  stackOverrides?: Record<string, number[]>
}): OverlayChampGuide | null {
  const out: OverlayChampGuide = {}
  const base = a.championKey ? a.sd?.champStats?.[a.championKey] : undefined
  if (a.championId === 'Kaisa' && a.sd && base && a.stats) {
    out.kaisa = kaisaEvolution({ stats: a.stats, level: a.level, base, req: a.kaisaReq, sd: a.sd, coreItems: a.coreItems })
  }
  if (a.championId === 'Aphelios') out.aphelios = apheliosNow(a.qAbility)
  const stack = stackNow(a.championId, a.gameTime, a.stackOverrides)
  if (stack) out.stack = stack
  return Object.keys(out).length ? out : null
}
