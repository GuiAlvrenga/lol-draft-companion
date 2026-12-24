import type { BuildStyle, BuildStyleId, ChampionSummary, OtpBuild, OtpPlayer, StaticData } from '../../shared/types'
import { popularBuild } from './buildVariants'
import { traitsFor } from './championTraits'

/**
 * Estilos de build (ex.: Kayn vermelho/azul, Cho'Gath tanque/AP): agrupa as
 * builds que os Monos jogaram pelo tipo dos itens e soma as partidas de cada grupo.
 */

const LABEL: Record<BuildStyleId, { label: string; sub: string; color: string }> = {
  ap: { label: 'AP', sub: 'Dano mágico', color: '#a78bfa' },
  tank: { label: 'Tanque', sub: 'Vida e resistências', color: '#34d399' },
  lethality: { label: 'Letalidade', sub: 'Assassino', color: '#60a5fa' },
  crit: { label: 'Crítico', sub: 'Dano contínuo', color: '#fbbf24' },
  onhit: { label: 'Ao contato', sub: 'Velocidade de ataque', color: '#22d3ee' },
  fighter: { label: 'Lutador', sub: 'Dano e vida', color: '#f87171' },
}

/** Nomes próprios de quem muda de forma. */
const CUSTOM: Record<string, Partial<Record<BuildStyleId, { label: string; sub: string; color: string }>>> = {
  Kayn: {
    fighter: { label: 'Kayn vermelho', sub: 'Rhaast • lutador', color: '#ef4444' },
    lethality: { label: 'Kayn azul', sub: 'Assassino', color: '#60a5fa' },
  },
}

export function itemStyle(id: number, sd: StaticData): BuildStyleId | null {
  const it = sd.items[String(id)]
  if (!it || it.tags.includes('Boots')) return null
  const has = (t: string) => it.tags.includes(t)
  if (has('CriticalStrike')) return 'crit'
  if (has('Lethality')) return 'lethality'
  if (has('OnHit') && has('AttackSpeed')) return 'onhit'
  if (has('SpellDamage')) return 'ap'
  if (has('Damage')) return 'fighter'
  if (has('Health') || has('Armor') || has('SpellBlock')) return 'tank'
  return null
}

/** Estilo de uma build: o tipo da maioria dos itens principais. Sem maioria, não classifica. */
export function styleOf(core: number[], sd: StaticData): BuildStyleId | null {
  const count = new Map<BuildStyleId, number>()
  for (const id of core.slice(0, 3)) {
    const s = itemStyle(id, sd)
    if (s) count.set(s, (count.get(s) ?? 0) + 1)
  }
  const best = [...count].sort((a, b) => b[1] - a[1])[0]
  return best && best[1] >= 2 ? best[0] : null
}

const MIN_GAMES = 25
const MIN_SHARE = 0.12

export function buildStyles(players: OtpPlayer[], champ: ChampionSummary, sd: StaticData | null): { styles: BuildStyle[]; players: OtpPlayer[] } {
  const none = { styles: [], players: [] }
  if (!sd) return none
  const groups = new Map<BuildStyleId, OtpPlayer[]>()
  let total = 0
  for (const p of players)
    for (const v of p.variants ?? []) {
      const s = styleOf(v.coreItems, sd)
      if (!s || !v.games) continue
      total += v.games
      groups.set(s, [...(groups.get(s) ?? []), { ...p, build: v, games: v.games, winRate: v.winRate ?? 50 }])
    }
  const kept = [...groups]
    .map(([id, list]) => ({ id, list, games: list.reduce((a, p) => a + p.games, 0) }))
    .filter((g) => g.games >= MIN_GAMES && g.games / total >= MIN_SHARE)
    .sort((a, b) => b.games - a.games)
    .slice(0, 3)
  if (kept.length < 2) return none

  const keptGames = kept.reduce((a, g) => a + g.games, 0)
  const out = kept.map((g) => {
    const meta = CUSTOM[champ.id]?.[g.id] ?? LABEL[g.id]
    const wins = g.list.reduce((a, p) => a + (p.games * p.winRate) / 100, 0)
    const winRate = Math.round((wins / g.games) * 1000) / 10
    const build: OtpBuild = { ...(popularBuild(g.list)?.build ?? g.list[0].build!), games: g.games, winRate }
    const style: BuildStyle = { id: g.id, playerId: `style-${g.id}`, ...meta, winRate, games: g.games, share: Math.round((g.games / keptGames) * 100), hint: null, recommended: false }
    const player: OtpPlayer = {
      id: style.playerId,
      kind: 'Estilo',
      playRate: null,
      proStreamer: null,
      vsComp: null,
      name: meta.label,
      tag: '',
      alias: null,
      region: 'Monos',
      tier: '',
      lp: 0,
      games: g.games,
      winRate,
      rank: 0,
      build,
    }
    return { style, player }
  })
  return { styles: out.map((o) => o.style), players: out.map((o) => o.player) }
}

const GOOD_VS: Record<BuildStyleId, { front?: true; squishy?: true; hint: string }> = {
  fighter: { front: true, hint: 'Melhor contra times que lutam de perto' },
  onhit: { front: true, hint: 'Melhor contra times com muita vida' },
  crit: { front: true, hint: 'Melhor em lutas longas' },
  lethality: { squishy: true, hint: 'Melhor contra times frágeis' },
  ap: { squishy: true, hint: 'Melhor contra times frágeis' },
  tank: { hint: 'Melhor quando falta linha de frente no seu time' },
}

/** Marca o estilo que encaixa melhor contra o time inimigo (com 3+ inimigos revelados). */
export function adviseStyles(styles: BuildStyle[], enemies: ChampionSummary[]): BuildStyle[] {
  const front = enemies.filter((c) => traitsFor(c).front >= 2).length
  const squishy = enemies.filter((c) => traitsFor(c).front === 0).length
  const want = enemies.length >= 3 ? (front >= 3 ? 'front' : squishy >= 3 ? 'squishy' : null) : null
  // Só recomenda quando um único estilo encaixa; se vários encaixam, a escolha é sua.
  const fits = want ? styles.filter((s) => GOOD_VS[s.id][want]) : []
  return styles.map((s) => {
    const recommended = fits.length === 1 && fits[0].id === s.id
    return {
      ...s,
      recommended,
      hint: recommended ? (want === 'front' ? `o time inimigo tem ${front} campeões que lutam na frente` : `o time inimigo tem ${squishy} campeões frágeis`) : GOOD_VS[s.id].hint,
    }
  })
}
