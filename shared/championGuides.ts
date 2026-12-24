import type { EvolutionSkill } from './types'

/**
 * Guias escritos à mão para ADCs com mecânica própria (id do Data Dragon).
 * Os números que mudam com o patch (requisitos da Kai'Sa, alcances) vêm do
 * Data Dragon; aqui ficam só as explicações.
 */
export interface ChampionGuide {
  title: string
  lines: string[]
  /** Combinações (Aphelios). */
  combos?: { label: string; text: string }[]
}

export const APHELIOS_WEAPONS = [
  { id: 'Calibrum', name: 'Calibrum', role: 'longo alcance: o Q marca e você ataca o marcado de longe' },
  { id: 'Severum', name: 'Severum', role: 'cura: ataques curam e o Q dispara rápido nos dois lados' },
  { id: 'Gravitum', name: 'Gravitum', role: 'lentidão: o Q enraíza quem está com lentidão' },
  { id: 'Infernum', name: 'Infernum', role: 'área: ataques em cone e o Q acerta vários' },
  { id: 'Crescendum', name: 'Crescendum', role: 'dano de perto: chakrams acumulam e o Q coloca uma torreta' },
] as const

export const APHELIOS_START = { main: 'Calibrum', off: 'Severum', queue: ['Gravitum', 'Infernum', 'Crescendum'] }

export const CHAMPION_GUIDES: Record<string, ChampionGuide> = {
  Kaisa: {
    title: "Evolução das habilidades",
    lines: [
      'Cada habilidade evolui quando você chega no requisito (os números vêm do Data Dragon e mudam com o patch).',
      'O overlay mostra quanto falta e qual item fecha cada evolução.',
      'Build de AD: feche o Q primeiro. Build de AP (Nashor): o W fecha no 2º item.',
      'O R depois do E deixa você entrar invisível e rápido.',
    ],
  },
  Aphelios: {
    title: 'A fila das armas',
    lines: [
      'Começa com Calibrum na mão e Severum de reserva; a fila é Gravitum → Infernum → Crescendum.',
      'Quando a munição da arma na mão acaba, ela vai para o fim da fila e a próxima entra no lugar. Gaste munição de propósito para chegar na combinação que você quer antes de uma luta.',
    ],
    combos: [
      { label: 'Lutar (teamfight)', text: 'Infernum na mão com Crescendum ou Gravitum de reserva; o R com Infernum acerta todo mundo.' },
      { label: 'Trocar na lane', text: 'Calibrum + Severum: cutuque com o Calibrum e troque para o Severum para curar.' },
      { label: 'Pegar alguém', text: 'Calibrum + Gravitum: marque de longe e prenda com o Q do Gravitum.' },
      { label: 'Duelo de perto', text: 'Crescendum + Severum: dano alto e cura quando o inimigo entra em você.' },
      { label: 'Evite', text: 'Ir para o dragão com Calibrum e Severum quase sem munição: gaste antes.' },
    ],
  },
  Jhin: {
    title: 'O 4º tiro',
    lines: [
      'Jhin tem 4 balas: o 4º tiro sempre é crítico e dá mais dano quanto menos vida o alvo tem.',
      'Velocidade de Ataque vira Dano de Ataque para ele, então itens com Vel. de Ataque rendem como dano.',
      'Recarregue (fique sem atacar) antes de uma troca para chegar com as 4 balas.',
    ],
  },
  Vayne: {
    title: 'Dano verdadeiro e parede',
    lines: [
      'Todo 3º golpe seguido no mesmo alvo dá dano verdadeiro pela vida máxima dele: bom contra tanques.',
      'O E empurra e atordoa se o alvo bater na parede: lute perto de paredes.',
      'Q durante o R deixa você invisível por um instante.',
    ],
  },
  Zeri: {
    title: 'Carga e mobilidade',
    lines: [
      'O Q é o seu ataque: ele escala com Vel. de Ataque e alcança mais que um ataque comum.',
      'O W atravessa paredes e vira um laser de longo alcance.',
      'O E pula paredes e deixa os próximos Q perfurarem.',
    ],
  },
  Smolder: {
    title: 'Acúmulos',
    lines: [
      'Marcos do Q: 25 explode em área, 125 solta mais projéteis, 225 queima e executa abaixo de 6,5% da vida.',
      'Use o Q nas tropas que vão morrer e em campeões sempre que puder: cada acerto conta.',
      'A meta para o minuto atual aparece no overlay; a sua evolução fica nesta página.',
    ],
  },
  Senna: {
    title: 'Almas',
    lines: [
      'Cada alma dá dano e, a cada 20, mais alcance.',
      'Almas caem de tropas e de campeões marcados: ataque as que aparecerem perto.',
      'Com poucas almas, jogue como suporte de cura; com muitas, você vira a carregadora do time.',
    ],
  },
  Draven: {
    title: 'Machados e Adoração',
    lines: [
      'Pegue os machados que caem para manter o dano alto; o W renova se você pegar um machado.',
      'Adoração acumula com abates de tropas e campeões: abater um inimigo dá o ouro extra acumulado.',
      'Ganhe o nível 2 e force trocas cedo: ele é mais forte no começo.',
    ],
  },
  Twitch: {
    title: 'Emboscada',
    lines: [
      'O Q deixa você invisível: use para chegar por trás numa luta.',
      'O R aumenta o alcance e faz os ataques atravessarem a fila de inimigos.',
      'O E explode o veneno acumulado: acumule bem antes de usar.',
    ],
  },
}

export function championGuide(championId: string | null | undefined): ChampionGuide | null {
  return (championId && CHAMPION_GUIDES[championId]) || null
}

/** Requisitos da Kai'Sa no Data Dragon (Q: e6, W: e2, E: e6 no rank 1). Usados se a leitura falhar. */
export const KAISA_DEFAULT_REQ: Record<EvolutionSkill, number> = { Q: 100, W: 100, E: 100 }

/** Ordem sugerida de evolução por tipo de build. */
export function kaisaOrder(style: 'AD' | 'AP'): EvolutionSkill[] {
  return style === 'AP' ? ['W', 'E', 'Q'] : ['Q', 'E', 'W']
}

/** Arma na mão do Aphelios pelo nome/id do Q que o jogo informa (null se não der para saber). */
export function apheliosWeapon(q: { id?: string; displayName?: string; rawDisplayName?: string } | undefined | null): string | null {
  if (!q) return null
  const text = `${q.id ?? ''} ${q.rawDisplayName ?? ''} ${q.displayName ?? ''}`
  const w = APHELIOS_WEAPONS.find((x) => new RegExp(x.id, 'i').test(text))
  return w?.name ?? null
}
