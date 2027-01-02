import type { BuildStats, ChampionSummary, ItemStep, Lane, MonoSummary, OtpBuild, SituationalHint, StaticData } from '../../shared/types'
import { traitsFor } from './championTraits'
import { finishedItems, keystone, type MonoSample } from './monoPick'
import type { MonoGame } from './providers/monoGames'

/** Contas que o detalhe da build mostra no Draft, tiradas das partidas dos Monos. */

const spellKey = (s: readonly number[]) => [...s].sort((a, b) => a - b).join(',')

function tally<T>(values: T[], key: (v: T) => string = String): { value: T; games: number }[] {
  const acc = new Map<string, { value: T; games: number }>()
  for (const value of values) {
    const cur = acc.get(key(value))
    if (cur) cur.games++
    else acc.set(key(value), { value, games: 1 })
  }
  return [...acc.values()].sort((a, b) => b.games - a.games)
}

const minuteOf = (g: MonoGame, id: number) => g.buys.find(([x]) => x === id)?.[1] ?? null

/** Minuto do meio (mediana) em que o item é fechado. Com menos de 3 jogos não diz nada. */
function usualMinute(games: MonoGame[], id: number): number | null {
  const m = games.map((g) => minuteOf(g, id)).filter((x): x is number => x !== null).sort((a, b) => a - b)
  if (m.length < 3) return null
  const half = m.length >> 1
  return Math.round(m.length % 2 ? m[half] : (m[half - 1] + m[half]) / 2)
}

/**
 * Conta dos itens da build. `games` é o recorte mostrado; `wide` são todas as partidas
 * da rota, usadas para o minuto (precisa de mais jogos).
 * Com ordem: cada item conta só nas partidas que seguiram os anteriores e chegaram até ele.
 */
export function buildStats(build: OtpBuild, games: MonoGame[], wide: MonoGame[], ordered: boolean, sd: StaticData): BuildStats {
  const ks = build.runes ? keystone(build.runes) : null
  const same = (list: MonoGame[]) => list.filter((g) => keystone(g.runes) === ks)
  const wider = same(wide).length >= 3 ? same(wide) : wide
  // Runa rara no recorte: vale o que eles fazem com ela em qualquer partida, não os itens de outra runa.
  const pool = same(games).length >= 3 ? same(games) : wider
  const any = (id: number, list: MonoGame[]): ItemStep => ({ id, minute: usualMinute(wider, id), games: list.filter((g) => minuteOf(g, id) !== null).length, of: list.length })

  let path = pool
  const core = build.coreItems.map((id, i): ItemStep => {
    if (!ordered) return any(id, pool)
    const reached = path.filter((g) => finishedItems(g, sd).length > i)
    path = reached.filter((g) => finishedItems(g, sd)[i] === id)
    return { id, minute: usualMinute(wider, id), games: path.length, of: reached.length }
  })
  // Depois dos principais: o item que mais aparece em seguida nas partidas longas.
  const next = ordered && core.length
    ? tally(wider.flatMap((g) => finishedItems(g, sd).slice(core.length, core.length + 1)).filter((id) => !build.coreItems.includes(id)))[0]
    : undefined
  return {
    games: games.length,
    wins: games.filter((g) => g.win).length,
    runeGames: games.filter((g) => keystone(g.runes) === ks).length,
    spells: tally(games.map((g) => g.spells), spellKey).slice(0, 4).map(({ value, games: n }) => ({ ids: value, games: n })),
    core,
    boots: build.boots ? any(build.boots, wider) : null,
    next: next && next.games >= 3 ? any(next.value, wider) : null,
  }
}

/** O que cada Mono fez no recorte: resultado, runa, feitiços e a sequência de itens mais comum. */
export function monoSummaries(samples: MonoSample[], lane: Lane, inScope: (g: MonoGame) => boolean, sd: StaticData): MonoSummary[] {
  return samples
    .flatMap(({ player, games: all }) => {
      const games = all.filter((g) => g.lane === lane && inScope(g))
      if (!games.length) return []
      const items: number[] = []
      let pool = games
      for (let i = 0; i < 4; i++) {
        const top = tally(pool.flatMap((g) => finishedItems(g, sd).slice(i, i + 1)))[0]
        if (!top) break
        items.push(top.value)
        pool = pool.filter((g) => finishedItems(g, sd)[i] === top.value)
      }
      const wins = games.filter((g) => g.win).length
      return [{
        id: player.id, name: player.alias ?? player.name, iconId: player.iconId ?? null, wins, losses: games.length - wins,
        rune: tally(games.map((g) => keystone(g.runes)))[0].value, spells: tally(games.map((g) => g.spells), spellKey)[0].value, items,
      }]
    })
    .sort((a, b) => b.wins + b.losses - (a.wins + a.losses) || b.wins - a.wins)
}

const names = (c: ChampionSummary[]) => c.length < 2 ? (c[0]?.name ?? '') : `${c.slice(0, -1).map((x) => x.name).join(', ')} e ${c[c.length - 1].name}`

/** Para que serve cada item situacional, e se o time inimigo desta partida pede por ele. */
export function situationalHints(ids: number[], enemies: ChampionSummary[], sd: StaticData): SituationalHint[] {
  const t = enemies.map((c) => ({ c, t: traitsFor(c) }))
  const who = (f: (x: ReturnType<typeof traitsFor>) => boolean) => t.filter((x) => f(x.t)).map((x) => x.c)
  const hint = (id: number, why: string | null, found: ChampionSummary[], min: number, verb: [string, string]): SituationalHint =>
    found.length >= min ? { id, hot: true, why: `Nesta partida: ${names(found)} ${verb[found.length > 1 ? 1 : 0]}` } : { id, hot: false, why }
  const out = ids.map((id): SituationalHint => {
    const tags = sd.items[String(id)]?.tags ?? []
    if (tags.includes('AntiHeal')) return hint(id, 'contra cura', who((x) => x.flags.includes('heal')), 1, ['cura', 'curam'])
    if (tags.includes('ArmorPenetration')) return hint(id, 'contra muita armadura', who((x) => x.front >= 2), 2, ['é tanque', 'são tanques'])
    if (tags.includes('MagicPenetration')) return hint(id, 'contra resistência mágica', who((x) => x.front >= 2), 2, ['é tanque', 'são tanques'])
    if (tags.includes('SpellBlock')) return hint(id, 'contra dano mágico', who((x) => x.dmg === 'AP'), 3, ['causa dano mágico', 'causam dano mágico'])
    if (tags.includes('Armor')) return hint(id, 'contra quem pula em você', who((x) => x.flags.includes('dive')), 2, ['pula em você', 'pulam em você'])
    return { id, hot: false, why: null }
  })
  return [...out.filter((x) => x.hot), ...out.filter((x) => !x.hot)].slice(0, 4)
}
