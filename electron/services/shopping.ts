import { buyPlan, hasPassive, type FighterStats, type FightStyle } from './buyValue'
import type { ShoppingList, ShoppingPart, StaticData } from '../../shared/types'

/**
 * Lista de compras: o que falta para o próximo item, com o preço de cada peça
 * já descontando o que está no inventário, e o que o ouro atual paga.
 * Com os seus atributos da partida, a ordem é pelo que mais ajuda agora
 * (buyValue.ts); sem eles, pela peça mais cara que cabe.
 */

type Items = StaticData['items']

/** Quanto falta pagar por um item, gastando do inventário as peças que já existem. */
function remaining(id: number, inv: number[], items: Items): number {
  const have = inv.indexOf(id)
  if (have >= 0) {
    inv.splice(have, 1)
    return 0
  }
  const it = items[String(id)]
  if (!it) return 0
  let price = it.gold
  for (const c of it.from ?? []) price -= (items[String(c)]?.gold ?? 0) - remaining(c, inv, items)
  return Math.max(0, price)
}

/** Preço que falta para fechar o item (o mesmo que a loja mostra). */
export function missingPrice(id: number, owned: number[], sd: StaticData): number {
  return remaining(id, [...owned], sd.items)
}

/** Marca o que o ouro paga: a peça mais cara que cabe vem primeiro, depois o que ainda couber no troco. */
function markAffordable(parts: ShoppingPart[], gold: number): void {
  let left = gold
  const open = parts.filter((p) => p.status !== 'owned').sort((a, b) => b.price - a.price)
  let first = true
  for (const p of open) {
    if (p.price > left) continue
    p.status = first ? 'first' : 'afford'
    first = false
    left -= p.price
  }
}

/** Você na partida: atributos, jeito do campeão e espaços livres no inventário. */
export interface Buyer {
  stats: FighterStats
  style: FightStyle
  freeSlots?: number
  /** Item da build depois do atual. */
  laterId?: number | null
}

export function itemShopping(itemId: number, owned: number[], gold: number, sd: StaticData, buyer?: Buyer | null): ShoppingList | null {
  const it = sd.items[String(itemId)]
  if (!it) return null
  const missing = missingPrice(itemId, owned, sd)
  const inv = [...owned]
  const parts: ShoppingPart[] = []
  let partsPrice = 0
  for (const c of it.from ?? []) {
    const price = remaining(c, inv, sd.items)
    partsPrice += price
    parts.push({ id: c, count: 1, price, status: price === 0 ? 'owned' : 'wait' })
  }
  let save: ShoppingList['save'] = null
  if (buyer && gold < missing) {
    const plan = buyPlan({ itemId, laterId: buyer.laterId, owned, gold, sd, ...buyer })
    save = plan.save
    plan.picks.forEach((pick, i) => {
      const status = i === 0 ? 'first' : 'afford'
      const gain = hasPassive(pick.id) ? 0 : Math.round(pick.damage * 100)
      const forId = plan.itemId === itemId ? pick.parent : plan.itemId
      const direct = parts.find((p) => p.id === pick.id && p.status === 'wait' && !p.forId && pick.parent === itemId)
      const same = parts.find((p) => p.id === pick.id && p.forId === forId)
      if (direct) Object.assign(direct, { status, gain })
      else if (same) Object.assign(same, { count: same.count + 1, price: same.price + pick.price, gain: (same.gain ?? 0) + gain })
      else parts.push({ id: pick.id, count: 1, price: pick.price, status, forId, gain })
    })
  } else markAffordable(parts, gold)
  // Nenhuma peça cabe no ouro: procura uma peça menor dentro delas.
  if (!buyer && gold < missing && !parts.some((p) => p.status === 'first')) {
    const small = smallerPart(parts.filter((p) => p.status === 'wait').map((p) => p.id), owned, gold, sd)
    if (small) parts.unshift(small)
  }
  const order: Record<ShoppingPart['status'], number> = { first: 0, afford: 1, wait: 2, owned: 3 }
  parts.sort((a, b) => order[a.status] - order[b.status])
  return { kind: 'item', itemId, total: it.gold, missing, canFinish: gold >= missing, combine: Math.max(0, missing - partsPrice), parts, save, boots: null }
}

function smallerPart(ids: number[], owned: number[], gold: number, sd: StaticData): ShoppingPart | null {
  const inv = [...owned]
  let best: ShoppingPart | null = null
  const visit = (id: number) => {
    for (const c of sd.items[String(id)]?.from ?? []) {
      const have = inv.indexOf(c)
      if (have >= 0) {
        inv.splice(have, 1)
        continue
      }
      const price = remaining(c, [...inv], sd.items)
      if (price > 0 && price <= gold && (!best || price > best.price)) best = { id: c, count: 1, price, status: 'first', forId: id }
      visit(c)
    }
  }
  ids.forEach(visit)
  return best
}

/** Começo da partida: os itens iniciais da build, com o que já foi comprado marcado. */
export function startShopping(startItems: number[], owned: { id: number; count: number }[], gold: number, sd: StaticData): ShoppingList | null {
  const want = new Map<number, number>()
  for (const id of startItems) if (sd.items[String(id)]) want.set(id, (want.get(id) ?? 0) + 1)
  if (!want.size) return null
  const parts: ShoppingPart[] = [...want].map(([id, count]) => {
    const have = owned.filter((o) => o.id === id).reduce((a, o) => a + o.count, 0)
    const left = Math.max(0, count - have)
    return { id, count: left || count, price: left * (sd.items[String(id)]?.gold ?? 0), status: left ? 'wait' : 'owned' }
  })
  const missing = parts.reduce((a, p) => a + p.price, 0)
  markAffordable(parts, gold)
  return { kind: 'start', itemId: null, total: missing, missing, canFinish: gold >= missing, combine: 0, parts, boots: null }
}

const START_UNTIL_SEC = 100
const BOOTS_AFTER_SEC = 240

/** Escolhe entre os itens iniciais e o próximo item, e lembra da bota. */
export function buildShopping(a: {
  gameTime: number
  loading: boolean
  gold: number
  nextId: number | null
  startItems: number[]
  boots: number | null
  inventory: { id: number; count: number }[]
  sd: StaticData
  buyer?: Buyer | null
}): ShoppingList | null {
  const owned = a.inventory.map((i) => i.id)
  if (a.gameTime < START_UNTIL_SEC) {
    const start = startShopping(a.startItems, a.inventory, a.gold, a.sd)
    if (start && start.missing > 0) return start
  }
  const list = a.nextId && !a.loading ? itemShopping(a.nextId, owned, a.gold, a.sd, a.buyer) : null
  if (!list) return null
  // Bota pronta = qualquer bota acima da básica (300 de ouro).
  const hasBoots = owned.some((id) => a.sd.items[String(id)]?.tags.includes('Boots') && a.sd.items[String(id)].gold >= 900)
  if (a.boots && !hasBoots && a.gameTime >= BOOTS_AFTER_SEC) {
    const price = missingPrice(a.boots, owned, a.sd)
    list.boots = { id: a.boots, price, afford: a.gold >= price }
  }
  return list
}
