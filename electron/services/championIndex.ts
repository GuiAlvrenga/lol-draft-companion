import type { ChampionIndex, ChampionLane, ChampionSummary, Lane } from '../../shared/types'
import { normalizeWr, type LaneList } from './providers/matchupStats'

/**
 * Lista de todos os campeões (aba Campeões): em que rotas cada um joga e o win
 * rate dele no elo. Tudo aqui é função pura para dar para testar.
 */

/** % mínimo dos jogos do campeão na rota para a rota aparecer na página dele. */
const LANE_MIN_PCT = 10
/** % mínimo para o campeão contar como "da rota" no filtro. */
const LANE_MAIN_PCT = 20
/** Atirador que a maioria joga em outra rota, mas que também é ADC. */
const EXTRA_ADCS = new Set(['235']) // Senna

/** Rotas de cada campeão, da mais jogada para a menos jogada. */
export function championIndex(lists: Partial<Record<Lane, LaneList | null>>): ChampionIndex {
  const all: Record<string, ChampionLane[]> = {}
  for (const [lane, list] of Object.entries(lists) as [Lane, LaneList | null][]) {
    if (!list) continue
    for (const [key, e] of Object.entries(list.champions))
      (all[key] ??= []).push({ lane, wr: Math.round(normalizeWr(e.wr, list.avgWr) * 10) / 10, games: e.games, pct: e.pctLane })
  }
  const adcs = adcKeys(lists.BOTTOM ?? null, [])
  const out: ChampionIndex = {}
  for (const [key, lanes] of Object.entries(all)) {
    lanes.sort((a, b) => b.pct - a.pct)
    const shown = lanes.filter((l, i) => i === 0 || l.pct >= LANE_MIN_PCT || (l.lane === 'BOTTOM' && adcs.has(key)))
    out[key] = {
      lanes: shown,
      filters: shown.filter((l, i) => (l.lane === 'BOTTOM' ? adcs.has(key) : i === 0 || l.pct >= LANE_MAIN_PCT)).map((l) => l.lane),
    }
  }
  return out
}

/** Quem é ADC: joga a maior parte das partidas no bot. Sem a lista do elo, vale a classe da Riot. */
export function adcKeys(bottom: LaneList | null, champs: Pick<ChampionSummary, 'key' | 'tags'>[]): Set<string> {
  if (!bottom) return new Set(champs.filter((c) => c.tags.includes('Marksman')).map((c) => c.key))
  return new Set(Object.entries(bottom.champions).filter(([key, e]) => e.pctLane >= 50 || EXTRA_ADCS.has(key)).map(([key]) => key))
}
