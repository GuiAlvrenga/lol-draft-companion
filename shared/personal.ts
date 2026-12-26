import type { MatchRecord, PersonalVs } from './types'

/** Junta as partidas registradas pelo app com as importadas do cliente, sem repetir (a do app tem mais dados). */
export function mergeMatches(history: MatchRecord[], imported: MatchRecord[]): MatchRecord[] {
  const same = (h: MatchRecord, i: MatchRecord) => h.championKey === i.championKey && Math.abs(h.at - i.at) < 10 * 60_000
  const extra = imported.filter((i) => !history.some((h) => same(h, i)))
  // A do app não sabe o número da partida nem dano, visão e participação: vêm da importada.
  const own = history.map((h) => {
    const i = imported.find((x) => same(h, x))
    return i
      ? { ...h, account: h.account ?? i.account, gameId: h.gameId ?? i.gameId, win: h.win ?? i.win, gold: h.gold ?? i.gold, damage: i.damage, damageShare: i.damageShare, killShare: i.killShare, vision: i.vision }
      : h
  })
  return [...own, ...extra].sort((a, b) => b.at - a.at)
}

/** Com quantos jogos o seu histórico começa a pesar. */
export const MIN_PERSONAL_GAMES = 3

function avg(list: MatchRecord[], f: (h: MatchRecord) => number | null | undefined): number | null {
  const v = list.map(f).filter((x): x is number => typeof x === 'number' && Number.isFinite(x))
  return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null
}

/** O seu desempenho contra cada campeão na rota (nada sobre os jogadores, só o campeão). */
export function personalVs(matches: MatchRecord[]): Record<string, PersonalVs> {
  const by = new Map<string, MatchRecord[]>()
  for (const m of matches) {
    if (!m.enemyKey || m.win === null || (m.mode ?? 'SR') !== 'SR') continue
    by.set(m.enemyKey, [...(by.get(m.enemyKey) ?? []), m])
  }
  const out: Record<string, PersonalVs> = {}
  for (const [enemyKey, list] of by) {
    const wins = list.filter((m) => m.win).length
    out[enemyKey] = {
      enemyKey,
      games: list.length,
      wins,
      deaths10: avg(list, (m) => m.deaths10),
      goldDiff10: avg(list, (m) => m.goldDiff10),
      cs10: avg(list, (m) => m.cs10),
      winBuild: list.find((m) => m.win && m.buildLabel)?.buildLabel ?? null,
      hard: list.length >= MIN_PERSONAL_GAMES && wins / list.length <= 0.4,
    }
  }
  return out
}

export interface ChampionRecord {
  games: number
  wins: number
  /** As últimas 5, da mais antiga para a mais nova. */
  last: { at: number; win: boolean }[]
}

/** Os seus jogos com cada campeão em Summoner's Rift, em todo o histórico (a lista vem da mais nova para a mais antiga). */
export function championRecords(matches: MatchRecord[]): Record<string, ChampionRecord> {
  const out: Record<string, ChampionRecord> = {}
  for (const m of matches) {
    if (m.win === null || (m.mode ?? 'SR') !== 'SR') continue
    const r = (out[m.championKey] ??= { games: 0, wins: 0, last: [] })
    r.games++
    if (m.win) r.wins++
    if (r.last.length < 5) r.last.unshift({ at: m.at, win: m.win })
  }
  return out
}
