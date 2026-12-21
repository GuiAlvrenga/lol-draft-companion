import { Check } from 'lucide-react'
import type { OtpBuild, RunePage, StaticData } from '../../shared/types'

/** Ícones de itens, feitiços, runas e habilidades (todos via dd://, com cache local). */

const SKILL_COLORS: Record<string, string> = { Q: '#d4af37', W: '#d4af37', E: '#d4af37', R: '#d4af37' }

export function ItemIcon({
  id,
  sd,
  size = 34,
  owned,
  label,
  className = '',
}: {
  id: number
  sd: StaticData | null
  size?: number
  owned?: boolean
  label?: string
  className?: string
}) {
  const item = sd?.items[String(id)]
  return (
    <div className={`relative shrink-0 ${className}`} style={{ width: size }} title={item ? `${item.name} • ${item.gold} ouro` : String(id)}>
      {item && sd ? (
        <img
          src={`dd://cdn/${sd.version}/img/item/${id}.png`}
          alt={item.name}
          draggable={false}
          style={{ width: size, height: size }}
          className={`rounded-md border object-cover ${owned ? 'border-gold' : 'border-border'}`}
        />
      ) : (
        <div style={{ width: size, height: size }} className="rounded-md border border-border bg-surface-2" />
      )}
      {owned && (
        <span className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-gold text-base">
          <Check size={11} strokeWidth={3} />
        </span>
      )}
      {label && <div className="mt-0.5 truncate text-center text-[9.5px] text-muted">{label}</div>}
    </div>
  )
}

export function SpellIcon({ id, sd, size = 34 }: { id: number; sd: StaticData | null; size?: number }) {
  const sp = sd?.spells[String(id)]
  if (!sp || !sd) return <div style={{ width: size, height: size }} className="rounded-md bg-surface-2" />
  return (
    <img
      src={`dd://cdn/${sd.version}/img/spell/${sp.image}`}
      alt={sp.name}
      title={sp.name}
      draggable={false}
      style={{ width: size, height: size }}
      className="rounded-md border border-border"
    />
  )
}

export function RuneIcon({ id, sd, size = 28, dim }: { id: number; sd: StaticData | null; size?: number; dim?: boolean }) {
  const r = sd?.runes[String(id)]
  if (!r) return <div style={{ width: size, height: size }} className="rounded-full bg-surface-2" title={String(id)} />
  return (
    <img
      src={`dd://cdn/img/${r.icon}`}
      alt={r.name}
      title={r.name}
      draggable={false}
      style={{ width: size, height: size }}
      className={`rounded-full ${dim ? 'opacity-60' : ''}`}
    />
  )
}

/** Fragmentos não estão no runesReforged.json: nomes e ícones fixos. */
const SHARDS: Record<number, { name: string; icon: string }> = {
  5008: { name: 'Força Adaptativa', icon: 'perk-images/StatMods/StatModsAdaptiveForceIcon.png' },
  5005: { name: 'Velocidade de Ataque', icon: 'perk-images/StatMods/StatModsAttackSpeedIcon.png' },
  5007: { name: 'Aceleração de Habilidade', icon: 'perk-images/StatMods/StatModsCDRScalingIcon.png' },
  5010: { name: 'Velocidade de Movimento', icon: 'perk-images/StatMods/StatModsMovementSpeedIcon.png' },
  5001: { name: 'Vida por Nível', icon: 'perk-images/StatMods/StatModsHealthPlusIcon.png' },
  5011: { name: 'Vida', icon: 'perk-images/StatMods/StatModsHealthScalingIcon.png' },
  5013: { name: 'Tenacidade e Resistência a Lentidão', icon: 'perk-images/StatMods/StatModsTenacityIcon.png' },
}

export function ShardIcon({ id, size = 20 }: { id: number; size?: number }) {
  const s = SHARDS[id]
  if (!s) return <div style={{ width: size, height: size }} className="rounded-full bg-surface-2" />
  return (
    <span className="flex items-center justify-center rounded-full border border-border bg-base/70" style={{ width: size + 6, height: size + 6 }}>
      <img src={`dd://cdn/img/${s.icon}`} alt={s.name} title={s.name} draggable={false} style={{ width: size, height: size }} />
    </span>
  )
}

/** Runas em linha: essencial grande, primárias, secundárias e fragmentos. */
export function RunesRow({ page, sd, compact }: { page: RunePage; sd: StaticData | null; compact?: boolean }) {
  const [keystone, ...rest] = page.selectedPerkIds
  const primary = rest.slice(0, 3)
  const secondary = rest.slice(3, 5)
  const shards = rest.slice(5, 8)
  const ks = sd?.runes[String(keystone)]
  return (
    <div className="flex items-center gap-3">
      <div className="flex items-center gap-2">
        <RuneIcon id={keystone} sd={sd} size={compact ? 30 : 40} />
        {compact && ks && <span className="text-[12.5px] font-medium">{ks.name}</span>}
      </div>
      <Divider />
      <div className="flex items-center gap-1.5">
        {primary.map((id) => (
          <RuneIcon key={id} id={id} sd={sd} size={compact ? 22 : 26} />
        ))}
      </div>
      <Divider />
      <div className="flex items-center gap-1.5">
        <RuneIcon id={page.subStyleId} sd={sd} size={compact ? 16 : 18} dim />
        {secondary.map((id) => (
          <RuneIcon key={id} id={id} sd={sd} size={compact ? 22 : 26} />
        ))}
      </div>
      <Divider />
      <div className="flex items-center gap-1">
        {shards.map((id, i) => (
          <ShardIcon key={`${id}-${i}`} id={id} size={compact ? 13 : 15} />
        ))}
      </div>
    </div>
  )
}

function Divider() {
  return <span className="h-7 w-px bg-border" />
}

export function AbilityIcon({ champKey, skill, sd, size = 22 }: { champKey: string; skill: string; sd: StaticData | null; size?: number }) {
  const ab = sd?.abilities[champKey]?.find((a) => a.key === skill)
  if (!ab || !sd)
    return (
      <span style={{ width: size, height: size }} className="flex items-center justify-center rounded bg-surface-2 text-[11px] font-bold text-gold">
        {skill}
      </span>
    )
  return (
    <img
      src={`dd://cdn/${sd.version}/img/spell/${ab.image}`}
      alt={ab.name}
      title={`${skill} • ${ab.name}`}
      draggable={false}
      style={{ width: size, height: size }}
      className="rounded border border-border"
    />
  )
}

/** Grade de skills 1-18 (Q/W/E/R x níveis), com destaque para o nível atual. */
export function SkillGrid({
  build,
  champKey,
  sd,
  currentLevel,
  levels = 18,
}: {
  build: OtpBuild
  champKey: string
  sd: StaticData | null
  currentLevel?: number
  levels?: number
}) {
  const cols = Array.from({ length: levels }, (_, i) => i + 1)
  return (
    <div className="grid items-center gap-[3px]" style={{ gridTemplateColumns: `28px repeat(${levels}, minmax(0, 1fr))` }}>
      <span />
      {cols.map((l) => (
        <span key={l} className={`text-center text-[10px] tabular-nums ${l === currentLevel ? 'font-semibold text-gold' : 'text-muted'}`}>
          {l}
        </span>
      ))}
      {['Q', 'W', 'E', 'R'].map((skill) => (
        <SkillRow key={skill} skill={skill} cols={cols} build={build} champKey={champKey} sd={sd} />
      ))}
    </div>
  )
}

function SkillRow({ skill, cols, build, champKey, sd }: { skill: string; cols: number[]; build: OtpBuild; champKey: string; sd: StaticData | null }) {
  return (
    <>
      <AbilityIcon champKey={champKey} skill={skill} sd={sd} />
      {cols.map((l) => {
        const on = build.skillOrder[l - 1] === skill
        return (
          <span
            key={l}
            className={`flex h-[22px] items-center justify-center rounded-[4px] border text-[10px] font-bold ${
              on ? 'border-gold/70 text-base' : 'border-border bg-base/40 text-transparent'
            }`}
            style={on ? { background: SKILL_COLORS[skill] } : undefined}
          >
            {on ? skill : '·'}
          </span>
        )
      })}
    </>
  )
}

export function tierPt(tier: string): string {
  const map: Record<string, string> = {
    CHALLENGER: 'Desafiante',
    GRANDMASTER: 'Grão-Mestre',
    MASTER: 'Mestre',
    DIAMOND: 'Diamante',
    EMERALD: 'Esmeralda',
    PLATINUM: 'Platina',
  }
  return map[tier] ?? tier
}

/** Mini-tag de função de um item situacional (como no esboço: Burst, Penetração, Defensivo). */
export function itemRole(id: number, sd: StaticData | null): string {
  const tags = sd?.items[String(id)]?.tags ?? []
  if (tags.includes('AntiHeal')) return 'Anti-cura'
  if (tags.includes('MagicPenetration') || tags.includes('ArmorPenetration')) return 'Penetração'
  if (tags.includes('Armor') || tags.includes('SpellBlock')) return 'Defensivo'
  if (tags.includes('Health') && !tags.includes('SpellDamage') && !tags.includes('Damage')) return 'Vida'
  if (tags.includes('CriticalStrike')) return 'Crítico'
  if (tags.includes('SpellDamage') || tags.includes('Damage')) return 'Dano'
  return 'Utilidade'
}
