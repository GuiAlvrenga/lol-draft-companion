/** Regras do jogo para subir habilidade: básica até a metade do nível (arredondada para cima), ult nos níveis 6, 11 e 16. */
const ULT_LEVELS = [6, 11, 16]

/** Quantos pontos a habilidade pode ter nesse nível. */
export function maxRank(skill: string, level: number): number {
  return skill === 'R' ? ULT_LEVELS.filter((l) => level >= l).length : Math.min(5, Math.ceil(level / 2))
}

export interface SkillProgress {
  /** Para cada posição da ordem: esse ponto já foi colocado? */
  done: boolean[]
  /** Posição da ordem que deve ser upada agora (ou no próximo nível); null = nada a upar. */
  next: number | null
}

/**
 * Compara a ordem da build com os pontos que você já colocou. Olha cada
 * habilidade, e não só quantos pontos foram gastos: se você upou algo fora da
 * ordem, a próxima indicação é o ponto da build que ficou faltando.
 */
export function skillProgress(order: string[], levels: Record<string, number>, level: number): SkillProgress {
  const left = { ...levels }
  const done = order.map((s) => {
    if (!(left[s] > 0)) return false
    left[s] -= 1
    return true
  })
  const spent = Object.values(levels).reduce((a, b) => a + b, 0)
  // Sem ponto sobrando, a indicação já é a do próximo nível.
  const at = Math.max(level, spent + 1)
  const can = (s: string) => (levels[s] ?? 0) < maxRank(s, at)
  // A ult não espera os pontos atrasados, se a build já a teria neste nível.
  const ult = order.findIndex((s, i) => s === 'R' && !done[i])
  if (ult >= 0 && ult < at && can('R')) return { done, next: ult }
  const next = order.findIndex((s, i) => !done[i] && can(s))
  return { done, next: next >= 0 ? next : null }
}
