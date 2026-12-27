import { describe, expect, it } from 'vitest'
import { bestParts, damageGain, fightStyle, type FighterStats } from '../electron/services/buyValue'
import { popularBuild } from '../electron/services/buildVariants'
import { describedStats } from '../electron/services/dataDragon'
import { itemShopping, type Buyer } from '../electron/services/shopping'
import { buyAlert } from '../electron/services/threatEngine'
import type { ItemStats, OtpBuild, OtpPlayer, StaticData } from '../shared/types'

const it_ = (gold: number, stats: ItemStats = {}, from: number[] = []) => ({ name: '', gold, image: '', tags: [], from, stats })
const sd: StaticData = {
  version: 'x',
  items: {
    '1036': it_(350, { ad: 10 }),
    '1037': it_(875, { ad: 25 }),
    '1038': it_(1300, { ad: 40 }),
    '1018': it_(600, { crit: 15 }),
    '1042': it_(250, { as: 10 }),
    '1052': it_(400, { ap: 20 }),
    '3144': it_(600, { as: 20 }, [1042, 1042]),
    '3031': it_(3500, { ad: 75, crit: 25 }, [1038, 1037, 1018]),
    '3032': it_(3000, { ad: 50, as: 45 }, [1038, 3144, 1036]),
    '3124': it_(3000, { ad: 30, ap: 30, as: 25 }, [1037, 1052, 1042]),
  },
  spells: {}, runes: {}, abilities: {},
}
const stats: FighterStats = { level: 4, ad: 80, bonusAd: 8, as: 0.72, baseAs: 0.64, crit: 0, ap: 0, haste: 0, hp: 900 }
const style = (championId: string, o = {}) => fightStyle({ championId, marksman: true, damage: 'AD', front: 0, apBuild: false, ...o })
const buyer = (o: Partial<Buyer> = {}): Buyer => ({ stats, style: style('Aphelios'), freeSlots: 5, ...o })
const picked = (l: ReturnType<typeof itemShopping>) => l!.parts.filter((p) => p.status === 'first' || p.status === 'afford').map((p) => p.id)

describe('peça que mais ajuda agora', () => {
  it('não manda Capa da Agilidade de primeira no Aphelios: junta para a Picareta', () => {
    const l = itemShopping(3031, [], 600, sd, buyer())!
    expect(picked(l)).toEqual([])
    expect(l.save).toMatchObject({ id: 1037, missing: 275 })
    expect(buyAlert(3031, 600, [], sd, buyer())).toBeNull()
  })

  it('se o item seguinte da build tem peça melhor que cabe, usa ela', () => {
    const l = itemShopping(3031, [], 600, sd, buyer({ laterId: 3032 }))!
    expect(picked(l)[0]).toBe(1036)
    expect(l.parts.find((p) => p.id === 1036)).toMatchObject({ status: 'first', forId: 3032 })
    expect(buyAlert(3031, 600, [], sd, buyer({ laterId: 3032 }))).toEqual({ itemId: 1036, full: false })
  })

  it('com a arma azul (Infernum) na mão o crítico passa a valer', () => {
    expect(picked(itemShopping(3031, [], 600, sd, buyer({ style: style('Aphelios', { aphelios: 'Infernum' }) })))).toEqual([1018])
  })

  it('a mesma peça vale diferente conforme o campeão', () => {
    const as = { as: 20 }
    expect(damageGain(as, stats, style('KogMaw'))).toBeGreaterThan(damageGain(as, stats, style('Jhin')) * 2)
    expect(bestParts(3124, [], 500, sd, stats, style('KogMaw'))[0].id).toBe(1042)
  })

  it('nunca passa do ouro nem repete o que já está no inventário', () => {
    for (let gold = 0; gold < 3000; gold += 125)
      for (const owned of [[], [1036], [1042], [1038], [1042, 1036]]) {
        const parts = bestParts(3032, owned, gold, sd, stats, style('Jinx'))
        expect(parts.reduce((a, p) => a + p.price, 0)).toBeLessThanOrEqual(gold)
        if (owned.includes(1038)) expect(parts.some((p) => p.id === 1038)).toBe(false)
      }
  })

  it('quando dá para fechar o item, fecha', () => {
    expect(itemShopping(3031, [1038, 1037, 1018], 725, sd, buyer())).toMatchObject({ canFinish: true, save: null })
  })

  it('inventário cheio não recebe peça que não junta com nada', () => {
    expect(bestParts(3032, [], 700, sd, stats, style('Jinx'), 0)).toEqual([])
  })
})

it('lê aceleração, letalidade e penetração do texto do item', () => {
  expect(describedStats('<stats><attention>20</attention> de Dano de Ataque<br><attention>10</attention> de Aceleração de Habilidade<br><attention>5</attention> de Letalidade</stats> 99 de Letalidade')).toEqual({ haste: 10, lethality: 5 })
  expect(describedStats('<stats><attention>18%</attention> de Penetração de Armadura</stats>')).toEqual({ armorPen: 18 })
})

it('a "Mais popular" segue a ordem em que os Monos compram', () => {
  const p = (id: string, coreItems: number[]) =>
    ({ id, games: 50, winRate: 50, build: { games: 50, coreItems, situational: [], startItems: [], boots: null, runes: null, spells: null, skillPriority: [], skillOrder: [] } as unknown as OtpBuild }) as unknown as OtpPlayer
  // 3031 é o mais usado, mas sempre como segundo ou terceiro item.
  expect(popularBuild([p('a', [3032, 3031, 3124]), p('b', [3032, 3031, 3124]), p('c', [3124, 3032, 3031])])!.build!.coreItems).toEqual([3032, 3031, 3124])
})
