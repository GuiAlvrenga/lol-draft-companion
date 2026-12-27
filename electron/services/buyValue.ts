import type { ItemStats, StaticData } from '../../shared/types'

/**
 * Quanto cada peça ajuda AGORA. Estima o ganho de dano com os atributos que
 * você tem na partida e o jeito do campeão, em vez de olhar só o preço.
 *
 * É uma estimativa: não simula combos, runas nem a passiva dos itens.
 */

/** Os seus atributos agora (o jogo informa todos). */
export interface FighterStats {
  level: number
  ad: number
  /** AD além do que o campeão ganha por nível. */
  bonusAd: number
  /** Ataques por segundo. */
  as: number
  /** Vel. de Ataque base: os itens somam em cima dela. */
  baseAs: number
  /** 0 a 1. */
  crit: number
  ap: number
  haste: number
  hp: number
}

/** Jeito do campeão: quanto do dano vem de ataques e quanto cada atributo rende nele. */
export interface FightStyle {
  /** Fatia do dano que vem de ataques básicos (0 a 1); o resto é das habilidades. */
  auto: number
  ad: number
  as: number
  crit: number
  /** Habilidades escalam com AP. */
  apCaster: boolean
  /** Quanto vida e resistências valem para ele. */
  tank: number
}

const MARKSMAN: FightStyle = { auto: 0.75, ad: 1, as: 1, crit: 1, apCaster: false, tank: 0.15 }
const CASTER_AP: FightStyle = { auto: 0.08, ad: 0.5, as: 0.5, crit: 0.3, apCaster: true, tank: 0.2 }
const FIGHTER: FightStyle = { auto: 0.45, ad: 1, as: 0.9, crit: 0.8, apCaster: false, tank: 0.6 }
const TANK: FightStyle = { auto: 0.25, ad: 0.7, as: 0.6, crit: 0.3, apCaster: true, tank: 1.6 }

/** Ajustes à mão para quem foge do padrão dos atiradores (id do Data Dragon). */
const STYLE: Record<string, Partial<FightStyle>> = {
  Akshan: { auto: 0.65 },
  Aphelios: { auto: 0.75, ad: 1.1 },
  Ashe: { auto: 0.8, crit: 1.1 },
  Caitlyn: { auto: 0.75, crit: 1.15 },
  Corki: { auto: 0.5 },
  Draven: { auto: 0.9, ad: 1.3, as: 0.8 },
  Ezreal: { auto: 0.4, crit: 0.6 },
  // Vel. de Ataque não acelera o Jhin: vira um pouco de AD.
  Jhin: { auto: 0.55, ad: 1.2, as: 0.35, crit: 0.9 },
  Jinx: { auto: 0.85, as: 1.1 },
  Kaisa: { auto: 0.7, as: 1.15 },
  Kalista: { auto: 0.85, as: 1.15, crit: 0.8 },
  KogMaw: { auto: 0.85, as: 1.25, crit: 0.8 },
  Lucian: { auto: 0.55, as: 0.75 },
  MissFortune: { auto: 0.5, as: 0.8 },
  Nilah: { auto: 0.7, crit: 1.2 },
  Quinn: { auto: 0.7 },
  Samira: { auto: 0.55, as: 0.8, crit: 1.1 },
  Senna: { auto: 0.65, as: 0.6 },
  Sivir: { auto: 0.7, crit: 1.1 },
  Smolder: { auto: 0.35, as: 0.6, crit: 0.9 },
  Tristana: { auto: 0.75, as: 1.1, crit: 1.1 },
  Twitch: { auto: 0.85, as: 1.15 },
  Varus: { auto: 0.6, as: 1.15, crit: 0.8 },
  Vayne: { auto: 0.85, as: 1.25, crit: 0.8 },
  Xayah: { auto: 0.7, crit: 1.1 },
  Yunara: { auto: 0.85, as: 1.1, crit: 1.1 },
  Zeri: { auto: 0.85, as: 0.9 },
}

export function fightStyle(a: { championId: string; marksman: boolean; damage: 'AD' | 'AP' | 'MX'; front: number; apBuild: boolean; aphelios?: string | null; kaisaNeedsAd?: boolean }): FightStyle {
  const base = a.marksman ? (a.apBuild ? { ...MARKSMAN, auto: 0.4, apCaster: true } : MARKSMAN) : a.front >= 3 ? TANK : a.damage === 'AP' || a.apBuild ? CASTER_AP : FIGHTER
  const s: FightStyle = { ...base, ...(a.apBuild ? {} : STYLE[a.championId]) }
  // Infernum (a arma azul): no crítico o cone abre mais e acerta mais gente.
  if (a.championId === 'Aphelios' && a.aphelios === 'Infernum') s.crit *= 1.5
  // Kai'Sa perto da evolução do Q: cada ponto de AD conta para fechar.
  if (a.championId === 'Kaisa' && a.kaisaNeedsAd && !a.apBuild) s.ad *= 1.2
  return s
}

const KEYS = ['ad', 'ap', 'as', 'crit', 'lethality', 'haste', 'hp', 'mana', 'armor', 'mr', 'lifesteal', 'armorPen', 'magicPen'] as const satisfies readonly (keyof ItemStats)[]

export function addStats(a: ItemStats, b: ItemStats, sign = 1): ItemStats {
  const out: ItemStats = {}
  for (const k of KEYS) {
    const v = (a[k] ?? 0) + sign * (b[k] ?? 0)
    if (v) out[k] = v
  }
  return out
}

/** Um crítico só rende em troca longa; no começo são poucos ataques por luta. */
const critTrust = (level: number) => Math.min(1, 0.6 + 0.05 * (level - 1))

/** Ganho estimado de dano (0,12 = +12%). */
export function damageGain(d: ItemStats, me: FighterStats, s: FightStyle): number {
  const crit0 = Math.min(1, me.crit)
  const crit1 = Math.min(1, me.crit + (d.crit ?? 0) / 100)
  // O crítico causa 200% do dano: cada 1% de chance soma 1% de dano em média.
  const w = s.crit * critTrust(me.level)
  const autoNow = me.ad * me.as * (1 + crit0 * w)
  const auto = (me.ad + (d.ad ?? 0) * s.ad) * (me.as + (me.baseAs * (d.as ?? 0) * s.as) / 100) * (1 + crit1 * w)
  const spellBase = 60 + 12 * me.level
  const spellOf = (bad: number, ap: number) => spellBase + (s.apCaster ? 0.7 * ap + 0.3 * bad : 0.9 * bad + 0.2 * ap)
  const spell = (spellOf(me.bonusAd + (d.ad ?? 0) * s.ad, me.ap + (d.ap ?? 0)) / spellOf(me.bonusAd, me.ap)) * (1 + (0.7 * (d.haste ?? 0)) / (100 + me.haste))
  // Penetração contra a armadura/RM típica do nível.
  const res = 30 + 4 * me.level
  const pen = (flat: number, pct: number) => (100 + res) / (100 + Math.max(0, res * (1 - pct / 100) - flat))
  const phys = pen(d.lethality ?? 0, d.armorPen ?? 0)
  const spellPen = s.apCaster ? pen(0, d.magicPen ?? 0) : phys
  return s.auto * ((auto / Math.max(1e-6, autoNow)) * phys - 1) + (1 - s.auto) * (spell * spellPen - 1)
}

/** Passivas de peça que mudam a conta e não são atributo (peso aproximado). */
const PASSIVE: Record<number, (s: FightStyle) => number> = {
  // Fulgor: o ataque depois de cada habilidade bate muito mais forte.
  3057: (s) => 0.35 * (1 - s.auto),
  // Lágrima: quanto antes começa a acumular, melhor.
  3070: () => 0.12,
}
export const hasPassive = (id: number): boolean => id in PASSIVE

/** Valor total: dano mais o que ajuda a ficar vivo e a usar habilidades. */
export function buyValue(d: ItemStats, me: FighterStats, s: FightStyle): number {
  const survive = (d.hp ?? 0) / Math.max(500, me.hp) + ((d.armor ?? 0) + (d.mr ?? 0)) / 2 / 130
  return damageGain(d, me, s) + s.tank * survive + ((d.lifesteal ?? 0) / 100) * 0.4 * s.auto + (d.mana ?? 0) * 0.00008
}

interface Node {
  id: number
  parent: number
  price: number
  gives: ItemStats
  children: Node[]
}

export interface PickedPart {
  id: number
  /** Item ou peça em que ela entra. */
  parent: number
  price: number
  value: number
  damage: number
}

/** Galhos do item que faltam, já descontando o inventário (mesma ordem de `remaining`). */
function tree(id: number, parent: number, inv: number[], sd: StaticData): { node: Node | null; credit: number; stats: ItemStats } {
  const it = sd.items[String(id)]
  if (!it) return { node: null, credit: 0, stats: {} }
  const have = inv.indexOf(id)
  if (have >= 0) {
    inv.splice(have, 1)
    return { node: null, credit: it.gold, stats: it.stats ?? {} }
  }
  const kids = (it.from ?? []).map((c) => tree(c, id, inv, sd))
  const credit = kids.reduce((a, k) => a + k.credit, 0)
  const stats = kids.reduce((a, k) => addStats(a, k.stats), {} as ItemStats)
  const children = kids.flatMap((k) => (k.node ? [k.node] : []))
  return { node: { id, parent, price: Math.max(0, it.gold - credit), gives: addStats(it.stats ?? {}, stats, -1), children }, credit, stats }
}

/**
 * Entre as peças que o ouro paga (e que a build usa), a combinação que mais
 * ajuda agora. A de maior valor vem primeiro.
 */
export function bestParts(itemId: number, owned: number[], gold: number, sd: StaticData, me: FighterStats, style: FightStyle, freeSlots = 6): PickedPart[] {
  const root = tree(itemId, 0, [...owned], sd).node
  if (!root) return []
  let best: { score: number; set: Node[] } = { score: 0, set: [] }
  const consider = (set: Node[], cost: number) => {
    if (!set.length) return
    const gives = set.reduce((a, n) => addStats(a, n.gives), {} as ItemStats)
    // Ouro parado não ajuda: um bônus pequeno desempata a favor de adiantar o item.
    const score = buyValue(gives, me, style) + set.reduce((a, n) => a + (PASSIVE[n.id]?.(style) ?? 0), 0) + (cost / 1000) * 0.03 - set.length * 0.005
    if (score > best.score + 1e-9) best = { score, set }
  }
  const walk = (queue: Node[], left: number, set: Node[], cost: number): void => {
    if (!queue.length) return consider(set, cost)
    const [n, ...rest] = queue
    // Junta peças que você já tem? Então não ocupa espaço novo.
    const needsSlot = set.filter((x) => x.price === sd.items[String(x.id)]?.gold).length
    if (n.price <= left && (n.price < (sd.items[String(n.id)]?.gold ?? 0) || needsSlot < freeSlots)) walk(rest, left - n.price, [...set, n], cost + n.price)
    walk([...n.children, ...rest], left, set, cost)
  }
  walk(root.children, gold, [], 0)
  return best.set
    .map((n) => ({ id: n.id, parent: n.parent, price: n.price, value: buyValue(n.gives, me, style) + (PASSIVE[n.id]?.(style) ?? 0), damage: damageGain(n.gives, me, style) }))
    .sort((a, b) => b.value - a.value || b.price - a.price)
}

/** Ajuda pouco: menos que isso, vale olhar outra opção. */
const WEAK = 0.1

export interface BuyPlan {
  picks: PickedPart[]
  /** As peças são de outro item da build (o próximo), não do atual. */
  itemId: number
  /** Melhor juntar: falta pouco para uma peça bem mais forte. */
  save: { id: number; missing: number; gain: number } | null
}

/**
 * O que comprar com esse ouro. Se o item atual só tem peça fraca que cabe
 * (ex.: Capa da Agilidade de primeira), olha uma peça do item seguinte da build
 * e, se também não houver, mostra quanto falta para a peça forte.
 */
export function buyPlan(a: { itemId: number; laterId?: number | null; owned: number[]; gold: number; sd: StaticData; stats: FighterStats; style: FightStyle; freeSlots?: number }): BuyPlan {
  const total = (p: PickedPart[]) => p.reduce((x, y) => x + y.value, 0)
  const from = (id: number, gold: number) => bestParts(id, a.owned, gold, a.sd, a.stats, a.style, a.freeSlots)
  const now: BuyPlan = { picks: from(a.itemId, a.gold), itemId: a.itemId, save: null }
  if (total(now.picks) >= WEAK) return now
  if (a.laterId) {
    const later = from(a.laterId, a.gold)
    if (total(later) >= WEAK && total(later) > total(now.picks) * 1.5) return { picks: later, itemId: a.laterId, save: null }
  }
  const soon = from(a.itemId, a.gold + SAVE_UP_TO)[0]
  if (now.picks.length && soon && soon.price > a.gold && soon.value > Math.max(WEAK, total(now.picks) * 2.5))
    return { picks: [], itemId: a.itemId, save: { id: soon.id, missing: soon.price - a.gold, gain: Math.round(soon.damage * 100) } }
  return now
}
/** Até quanto vale esperar por uma peça melhor (umas duas ondas de tropas). */
const SAVE_UP_TO = 300
