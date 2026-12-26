import baron from '../assets/lol/baron.png?inline'
import dragon from '../assets/lol/dragon.png?inline'
import chemtech from '../assets/lol/dragon_chemtech.png?inline'
import cloud from '../assets/lol/dragon_cloud.png?inline'
import elder from '../assets/lol/dragon_elder.png?inline'
import hextech from '../assets/lol/dragon_hextech.png?inline'
import infernal from '../assets/lol/dragon_infernal.png?inline'
import mountain from '../assets/lol/dragon_mountain.png?inline'
import ocean from '../assets/lol/dragon_ocean.png?inline'
import faceBaron from '../assets/lol/face_baron.png?inline'
import faceDragon from '../assets/lol/face_dragon.png?inline'
import faceGrubs from '../assets/lol/face_grubs.png?inline'
import faceHerald from '../assets/lol/face_herald.png?inline'
import gold from '../assets/lol/gold.png?inline'
import grub from '../assets/lol/grub.png?inline'
import inhibitor from '../assets/lol/inhibitor.png?inline'
import minionBlue from '../assets/lol/minion_blue.png?inline'
import minionRed from '../assets/lol/minion_red.png?inline'
import herald from '../assets/lol/riftherald.png?inline'
import tower from '../assets/lol/tower.png?inline'

/** Ícones do próprio LoL que não existem no Data Dragon (vão dentro do app, sem baixar nada). */
export const LOL_ICONS = { baron, dragon, elder, gold, grub, herald, inhibitor, tower, minionBlue, minionRed, faceBaron, faceDragon, faceGrubs, faceHerald }
export type LolIconId = keyof typeof LOL_ICONS

const DRAGONS: Record<string, string> = { Fire: infernal, Water: ocean, Earth: mountain, Air: cloud, Hextech: hextech, Chemtech: chemtech, Elder: elder }

export function LolIcon({ id, size, title, off = false, round = false }: { id: LolIconId; size: number; title?: string; off?: boolean; round?: boolean }) {
  return <Img src={LOL_ICONS[id]} size={size} title={title} off={off} round={round} />
}

/** Dragão pelo tipo que o jogo informa ("Fire", "Water"…). */
export function DragonIcon({ type, size, title }: { type: string; size: number; title?: string }) {
  return <Img src={DRAGONS[type] ?? dragon} size={size} title={title} />
}

function Img({ src, size, title, off, round }: { src: string; size: number; title?: string; off?: boolean; round?: boolean }) {
  return (
    <img
      src={src}
      alt={title ?? ''}
      title={title}
      draggable={false}
      style={{ width: size, height: size }}
      className={`shrink-0 object-contain ${round ? 'rounded-full' : ''} ${off ? 'opacity-25 grayscale' : ''}`}
    />
  )
}
