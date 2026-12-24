import type { BuildSwap, ChampionSummary, OtpBuild, StaticData } from '../../shared/types'
import { traitsFor } from './championTraits'

/**
 * Adapta a build ao time inimigo: no máximo uma troca de bota e uma de item.
 * Depende só dos campeões da partida, então não fica mudando durante o jogo.
 */

const MERCS = 3111
const STEELCAPS = 3047

type Need = 'antiheal' | 'pen' | 'armor' | 'mr'
type Cls = 'AP' | 'MARKSMAN' | 'AD' | 'TANK'

/** Itens de referência quando a build não tem um situacional do tipo pedido. */
const FALLBACK: Record<Cls, Record<Need, number[]>> = {
  AP: { antiheal: [3165], pen: [3135, 3137], armor: [3157], mr: [3102] },
  MARKSMAN: { antiheal: [3033], pen: [3036], armor: [3026], mr: [3156] },
  AD: { antiheal: [6609, 3033], pen: [6694, 3071], armor: [6333, 3026], mr: [3156] },
  TANK: { antiheal: [3075], pen: [], armor: [3143, 3110], mr: [4401, 3065] },
}

/** Itens que o jogo não deixa ter juntos (penetração de armadura; salva-vidas). */
const EXCLUSIVE = [
  new Set([3033, 3036, 6694, 3071, 3302]),
  new Set([3135, 3137, 3302]),
  new Set([3156, 3053, 6673, 3155]),
]

const REASON: Record<Need, string> = { antiheal: 'contra cura', pen: 'contra tanques', armor: 'contra dano físico', mr: 'contra dano mágico' }

function classOf(champ: ChampionSummary): Cls {
  const t = traitsFor(champ)
  if (t.front >= 3) return 'TANK'
  if (t.dmg === 'AP') return 'AP'
  return champ.tags.includes('Marksman') ? 'MARKSMAN' : 'AD'
}

function covers(need: Need, id: number, sd: StaticData, cls: Cls): boolean {
  const tags = sd.items[String(id)]?.tags ?? []
  switch (need) {
    case 'antiheal':
      return tags.includes('AntiHeal')
    case 'pen':
      return cls === 'AP' ? [3135, 3137].includes(id) : [3033, 3036, 6694, 3071, 3302].includes(id)
    case 'armor':
      return tags.includes('Armor') && !tags.includes('Boots')
    case 'mr':
      return tags.includes('SpellBlock') && !tags.includes('Boots')
  }
}

const names = (list: ChampionSummary[]) => {
  const n = list.slice(0, 3).map((c) => c.name)
  return n.length > 1 ? `${n.slice(0, -1).join(', ')} e ${n.at(-1)}` : (n[0] ?? '')
}

export function adaptBuild(a: {
  build: OtpBuild
  me: ChampionSummary
  enemies: ChampionSummary[]
  owned: number[]
  /** Trocas que você desfez nesta partida (id do item que entraria). */
  reverted: Set<number>
  sd: StaticData
}): { build: OtpBuild; swaps: BuildSwap[] } {
  const { build, me, enemies, owned, reverted, sd } = a
  const swaps: BuildSwap[] = []
  if (enemies.length < 4) return { build, swaps }
  const cls = classOf(me)
  const traits = enemies.map((c) => ({ c, t: traitsFor(c) }))
  const ad = traits.filter((x) => x.t.dmg === 'AD').map((x) => x.c)
  const ap = traits.filter((x) => x.t.dmg === 'AP').map((x) => x.c)
  const cc = traits.filter((x) => x.t.cc >= 2).map((x) => x.c)
  const healers = traits.filter((x) => x.t.flags.includes('heal')).map((x) => x.c)
  const tanks = traits.filter((x) => x.t.front >= 3).map((x) => x.c)
  const exists = (id: number) => Boolean(sd.items[String(id)])

  // Bota: atirador depende da velocidade de ataque, então fica com a dele.
  let boots = build.boots
  if (boots && cls !== 'MARKSMAN' && ![MERCS, STEELCAPS].includes(boots) && !owned.includes(boots)) {
    const pick =
      ad.length >= 4
        ? { to: STEELCAPS, reason: 'contra dano físico', detail: `${ad.length} campeões de dano físico no time inimigo.` }
        : cc.length >= 3 && ap.length >= 2
          ? { to: MERCS, reason: 'contra controle', detail: `${names(cc)} prendem você.` }
          : ap.length >= 4
            ? { to: MERCS, reason: 'contra dano mágico', detail: `${ap.length} campeões de dano mágico no time inimigo.` }
            : null
    if (pick && exists(pick.to)) {
      const active = !reverted.has(pick.to)
      swaps.push({ slot: 'boots', from: boots, ...pick, active })
      if (active) boots = pick.to
    }
  }

  const needs: { need: Need; detail: string }[] = []
  if (healers.length >= 2) needs.push({ need: 'antiheal', detail: `${names(healers)} curam muito.` })
  if (tanks.length >= 2) needs.push({ need: 'pen', detail: `${names(tanks)} aguentam muito dano.` })
  if (ad.length >= 4) needs.push({ need: 'armor', detail: `${ad.length} campeões de dano físico no time inimigo.` })
  if (ap.length >= 4) needs.push({ need: 'mr', detail: `${ap.length} campeões de dano mágico no time inimigo.` })

  let core = build.coreItems
  for (const { need, detail } of needs) {
    if (core.some((id) => covers(need, id, sd, cls))) continue
    const options = [...build.situational.filter((id) => covers(need, id, sd, cls)), ...FALLBACK[cls][need]].filter((id) => exists(id) && !core.includes(id))
    const found = options.map((to) => ({ to, slot: slotFor(to, core, owned) })).find((x) => x.slot > 0)
    if (!found) continue
    const active = !reverted.has(found.to)
    swaps.push({ slot: 'core', from: core[found.slot], to: found.to, reason: REASON[need], detail, active })
    if (active) core = core.map((id, i) => (i === found.slot ? found.to : id))
    break
  }
  if (!swaps.some((s) => s.active)) return { build, swaps }
  return { build: { ...build, boots, coreItems: core, situational: build.situational.filter((id) => !core.includes(id)) }, swaps }
}

/** Posição que o item novo ocupa: a do item incompatível ou a última ainda não comprada (nunca a primeira). */
function slotFor(to: number, core: number[], owned: number[]): number {
  const group = EXCLUSIVE.filter((g) => g.has(to))
  const clash = core.findIndex((id) => group.some((g) => g.has(id)))
  // O item incompatível já foi comprado (ou é o primeiro da build): melhor não trocar.
  if (clash >= 0) return clash > 0 && !owned.includes(core[clash]) ? clash : -1
  if (owned.some((id) => id !== to && group.some((g) => g.has(id)))) return -1
  for (let i = core.length - 1; i > 0; i--) if (!owned.includes(core[i])) return i
  return -1
}
