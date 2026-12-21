import type { ChampionSummary } from '../../shared/types'

/**
 * Perfil de cada campeão para o Raio-X da Comp e para as condições do Tier 3.
 *
 * Tabela curada à mão (o Data Dragon não traz tipo de dano, CC ou força no late).
 * Campeões que não estão aqui (lançamentos novos) caem na heurística pelas tags
 * e pelos atributos do Data Dragon.
 *
 * Escalas: front, cc e late vão de 0 a 3.
 *   front 3 = tanque de verdade, 2 = bruiser/semi-tanque, 1 = aguenta um pouco
 *   cc    3 = muito controle de grupo, 0 = quase nenhum
 *   late  3 = hiper-scaling, 1 = neutro, 0 = forte cedo e cai no late
 */

export type DamageType = 'AD' | 'AP' | 'MX'
export type TraitFlag = 'engage' | 'dive' | 'pick' | 'poke' | 'heal'

export interface ChampionTraits {
  dmg: DamageType
  front: number
  cc: number
  late: number
  flags: TraitFlag[]
}

// Formato: "Id Dano Front CC Late flags,separadas,por,vírgula"
const TABLE = `
Aatrox AD 2 1 1 heal,dive
Ahri AP 0 2 1 pick
Akali AP 0 0 1 dive
Akshan AD 0 0 1 -
Alistar AP 3 3 1 engage
Ambessa AD 1 1 1 dive
Amumu AP 3 3 1 engage
Anivia AP 0 2 2 -
Annie AP 0 2 1 engage
Aphelios AD 0 1 3 -
Ashe AD 0 2 1 engage,pick
AurelionSol AP 0 1 3 -
Aurora AP 0 2 1 -
Azir AP 0 2 3 -
Bard AP 0 2 1 pick
Belveth AD 1 1 2 dive
Blitzcrank AP 2 3 0 pick,engage
Brand AP 0 1 1 poke
Braum AP 3 2 1 -
Briar AD 1 1 0 dive,heal
Caitlyn AD 0 1 1 poke
Camille AD 1 2 2 dive,pick
Cassiopeia AP 0 2 2 -
Chogath AP 3 2 2 -
Corki MX 0 0 2 poke
Darius AD 2 1 1 -
Diana AP 1 2 1 dive,engage
DrMundo AD 3 0 2 heal
Draven AD 0 1 0 -
Ekko AP 0 1 1 dive
Elise AP 0 1 0 dive,pick
Evelynn AP 0 1 1 pick
Ezreal AD 0 0 1 poke
Fiddlesticks AP 0 2 1 engage
Fiora AD 1 1 2 heal
Fizz AP 0 1 1 dive
Galio AP 3 3 1 engage
Gangplank AD 0 1 2 -
Garen AD 2 1 1 -
Gnar AD 2 2 1 engage
Gragas AP 2 2 1 engage
Graves AD 1 0 1 -
Gwen AP 1 0 2 heal
Hecarim AD 2 2 1 dive,engage
Heimerdinger AP 0 1 1 poke
Hwei AP 0 2 2 poke
Illaoi AD 2 1 1 heal
Irelia AD 1 1 1 dive
Ivern AP 0 1 1 -
Janna AP 0 2 1 -
JarvanIV AD 2 2 0 engage,dive
Jax MX 2 1 2 dive
Jayce AD 0 1 0 poke
Jhin AD 0 1 1 pick,poke
Jinx AD 0 1 3 -
KSante AD 3 2 1 engage
Kaisa MX 0 0 2 dive
Kalista AD 0 2 0 -
Karma AP 0 1 1 poke
Karthus AP 0 0 2 -
Kassadin AP 0 0 3 dive
Katarina AP 0 0 1 dive
Kayle MX 0 0 3 -
Kayn AD 1 1 2 dive,heal
Kennen AP 1 3 1 engage
Khazix AD 0 0 1 pick
Kindred AD 0 1 2 -
Kled AD 2 1 0 dive,engage
KogMaw MX 0 0 3 -
Leblanc AP 0 1 0 pick
LeeSin AD 1 1 0 dive,pick
Leona AP 3 3 1 engage
Lillia AP 1 2 1 -
Lissandra AP 1 3 1 engage
Lucian AD 0 0 0 -
Lulu AP 0 2 1 -
Lux AP 0 2 1 poke,pick
Malphite AP 3 3 1 engage
Malzahar AP 0 2 2 pick
Maokai AP 3 3 1 engage
MasterYi AD 0 0 2 heal
Mel AP 0 1 2 poke
Milio AP 0 1 1 heal
MissFortune AD 0 0 1 -
MonkeyKing AD 2 2 1 engage,dive
Mordekaiser AP 2 1 1 heal
Morgana AP 0 2 1 pick
Naafiri AD 0 0 0 dive
Nami AP 0 2 1 heal
Nasus AD 2 1 3 -
Nautilus AP 3 3 1 engage,pick
Neeko AP 0 3 1 engage
Nidalee AP 0 0 0 poke,heal
Nilah AD 0 1 2 heal
Nocturne AD 1 1 1 dive
Nunu AP 3 2 1 engage
Olaf AD 2 0 0 heal,dive
Orianna AP 0 3 2 -
Ornn AP 3 3 2 engage
Pantheon AD 1 1 0 dive
Poppy AD 3 2 1 engage
Pyke AD 0 2 0 pick
Qiyana AD 0 2 1 engage
Quinn AD 0 0 0 -
Rakan AP 1 3 1 engage
Rammus AP 3 2 1 engage
RekSai AD 2 1 0 dive
Rell AP 3 3 1 engage
Renata AP 0 2 1 -
Renekton AD 2 1 0 dive,heal
Rengar AD 0 1 1 pick,dive
Riven AD 1 1 1 dive
Rumble AP 1 1 1 -
Ryze AP 0 1 2 -
Samira AD 0 1 1 dive,heal
Sejuani AP 3 3 1 engage
Senna AD 0 1 3 heal,poke
Seraphine AP 0 2 1 heal,poke
Sett AD 2 2 1 engage
Shaco AD 0 1 1 pick
Shen AP 3 2 1 dive,engage
Shyvana MX 2 0 2 -
Singed AP 2 2 1 -
Sion AD 3 3 1 engage
Sivir AD 0 0 2 -
Skarner AD 3 3 1 engage,pick
Smolder MX 0 0 3 poke
Sona AP 0 2 2 heal
Soraka AP 0 1 1 heal
Swain AP 2 2 1 heal
Sylas AP 1 1 1 heal,dive
Syndra AP 0 2 1 pick
TahmKench AP 3 1 1 -
Taliyah AP 0 2 1 -
Talon AD 0 0 0 dive
Taric AP 2 2 1 heal
Teemo AP 0 1 1 poke
Thresh AP 2 3 1 pick,engage
Tristana AD 0 1 3 -
Trundle AD 2 1 1 heal
Tryndamere AD 0 0 2 -
TwistedFate AP 0 2 1 pick
Twitch MX 0 0 3 -
Udyr MX 2 1 1 -
Urgot AD 2 1 1 -
Varus MX 0 2 1 poke,pick
Vayne AD 0 1 3 -
Veigar AP 0 2 3 -
Velkoz AP 0 1 1 poke
Vex AP 0 2 1 -
Vi AD 1 2 1 dive,engage,pick
Viego AD 1 1 1 heal,dive
Viktor AP 0 1 2 poke
Vladimir AP 0 0 3 heal
Volibear MX 3 2 1 dive
Warwick AD 2 2 0 heal,dive
Xayah AD 0 1 2 -
Xerath AP 0 1 1 poke
XinZhao AD 1 1 0 dive
Yasuo AD 0 1 2 -
Yone AD 0 1 2 dive
Yorick AD 1 0 2 -
Yuumi AP 0 1 2 heal
Zac AP 3 3 1 engage,heal
Zed AD 0 0 1 dive,pick
Zeri AD 0 0 3 -
Ziggs AP 0 1 1 poke
Zilean AP 0 1 2 -
Zoe AP 0 1 1 poke,pick
Zyra AP 0 2 1 poke
`

const CURATED: Record<string, ChampionTraits> = Object.fromEntries(
  TABLE.trim()
    .split('\n')
    .map((line) => {
      const [id, dmg, front, cc, late, flags] = line.trim().split(/\s+/)
      return [
        id,
        {
          dmg: dmg as DamageType,
          front: Number(front),
          cc: Number(cc),
          late: Number(late),
          flags: flags === '-' ? [] : (flags.split(',') as TraitFlag[]),
        },
      ]
    }),
)

/** Perfil de um campeão: tabela curada ou, se não houver, heurística do Data Dragon. */
export function traitsFor(champ: Pick<ChampionSummary, 'id' | 'tags' | 'info'>): ChampionTraits {
  const curated = CURATED[champ.id]
  if (curated) return curated

  const { attack, magic, defense } = champ.info
  const dmg: DamageType = magic >= attack + 2 ? 'AP' : attack >= magic + 2 ? 'AD' : 'MX'
  const tank = champ.tags.includes('Tank')
  const fighter = champ.tags.includes('Fighter')
  const front = tank ? 3 : fighter && defense >= 6 ? 2 : fighter ? 1 : 0
  const cc = tank || champ.tags.includes('Support') ? 2 : 1
  const flags: TraitFlag[] = []
  if (tank) flags.push('engage')
  if (champ.tags.includes('Assassin')) flags.push('dive')
  return { dmg, front, cc, late: 1, flags }
}

export function hasCuratedTraits(id: string): boolean {
  return id in CURATED
}
