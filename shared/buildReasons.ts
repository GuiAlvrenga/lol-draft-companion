import type { OtpPlayer, StaticData } from './types'

/** Textos e contas dos cards de build do Draft: por que pegar cada uma. */

/** Abaixo disso a taxa de vitória diz pouco. */
export const FEW_GAMES = 40

export interface ReasonContext {
  champ: string
  enemy: string | null
  players: OtpPlayer[]
  sd: StaticData | null
}

export const isPlayerBuild = (p: OtpPlayer): boolean => Boolean(p.tier)
/** A Riot proíbe mostrar taxa de vitória de itens da Arena. */
export const isArenaBuild = (p: OtpPlayer): boolean => p.region === 'Arena'
/** A "Mais popular" dos Monos e os estilos juntam os itens mais usados: não existe ordem de compra. */
export const hasItemOrder = (p: OtpPlayer): boolean => p.id !== 'popular' && p.kind !== 'Estilo' && !isArenaBuild(p)
export const itemName = (id: number, sd: StaticData | null): string | null => sd?.items[String(id)]?.name ?? null

/** Frase curta do card fechado. */
export function buildReason(p: OtpPlayer, c: ReasonContext): string {
  if (isArenaBuild(p) && p.kind !== 'Favorita') return p.id === 'arena-second' ? 'É o segundo conjunto de itens mais usado.' : 'É o conjunto de itens mais usado.'
  switch (p.kind) {
    case 'Favorita':
      return `É a build que você salvou para ${c.champ}.`
    case 'Vs oponente':
      return `É a mais usada contra ${c.enemy ?? 'o seu oponente'} no elo escolhido.`
    case 'Mais popular':
      return p.id === 'popular' ? `Junta o que ${p.region} de ${c.champ} mais usam.` : `É a mais usada no ${p.region}.`
    case 'Maior WR':
      return isPlayerBuild(p) ? `Melhor resultado entre os Monos de ${c.champ}, contando vitórias e número de jogos.` : `É a que mais ganha no ${p.region}.`
    case 'Estilo':
      return 'É o que os Monos usam quando jogam nesse estilo.'
    default: {
      const first = p.build?.coreItems[0] ? itemName(p.build.coreItems[0], c.sd) : null
      const start = first ? ` e começa por ${first}` : ''
      return p.playRate !== null ? `Joga ${c.champ} em ${Math.round(p.playRate * 100)}% das partidas${start}.` : `Joga ${c.champ} em elo alto${start}.`
    }
  }
}

const ANSWERS: [RegExp, string][] = [
  [/tanques/, 'ArmorPenetration'],
  [/tanques/, 'MagicPenetration'],
  [/cura/, 'AntiHeal'],
  [/muito AD/, 'Armor'],
  [/muito AP/, 'SpellBlock'],
]

/** Item da build que responde ao que o time inimigo tem (só na marcada como melhor contra a comp). */
export function compAnswer(p: OtpPlayer, sd: StaticData | null): string | null {
  if (!p.vsComp || !p.build) return null
  const items = [...p.build.coreItems, ...p.build.situational.slice(0, 4)]
  for (const [re, tag] of ANSWERS) {
    if (!re.test(p.vsComp)) continue
    const id = items.find((i) => sd?.items[String(i)]?.tags.includes(tag))
    if (id) return `Tem ${itemName(id, sd)} para jogar contra ${p.vsComp.replace('Melhor vs ', '')}.`
  }
  return null
}

/** O que muda nos itens principais em relação à "Mais popular". */
export function diffFromPopular(p: OtpPlayer, players: OtpPlayer[]): { enters: number[]; leaves: number[] } | null {
  const pop = players.find((x) => x.kind === 'Mais popular')
  if (!pop?.build || !p.build || p.id === pop.id) return null
  const mine = p.build.coreItems
  const theirs = pop.build.coreItems
  return { enters: mine.filter((i) => !theirs.includes(i)), leaves: theirs.filter((i) => !mine.includes(i)) }
}
