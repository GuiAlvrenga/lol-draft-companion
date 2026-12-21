import type { ReactNode } from 'react'
import type { ChampionSummary } from '../../shared/types'
import { championIcon } from '../lib/dd'
import { useApp } from '../store/appStore'

export function Toggle({
  checked,
  onChange,
  disabled,
  label,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  disabled?: boolean
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-5 w-9 shrink-0 rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
        checked ? 'border-gold bg-gold/90' : 'border-border bg-surface-2'
      }`}
    >
      <span
        className={`absolute top-0.5 h-3.5 w-3.5 rounded-full transition-all ${
          checked ? 'left-[18px] bg-base' : 'left-0.5 bg-muted'
        }`}
      />
    </button>
  )
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'gold' | 'positive' | 'negative' }) {
  const tones = {
    neutral: 'border-border bg-surface-2 text-muted',
    gold: 'border-gold/40 bg-gold/10 text-gold',
    positive: 'border-positive/30 bg-positive/10 text-positive',
    negative: 'border-negative/30 bg-negative/10 text-negative',
  }
  return <span className={`inline-flex items-center rounded border px-1.5 py-px text-[10.5px] font-medium ${tones[tone]}`}>{children}</span>
}

export function ChampionIcon({ champion, size = 48, className = '' }: { champion?: ChampionSummary; size?: number; className?: string }) {
  const version = useApp((s) => s.dataStatus?.version ?? null)
  const style = { width: size, height: size }
  if (!champion || !version) return <div style={style} className={`rounded-md bg-surface-2 ${className}`} />
  return (
    <img
      src={championIcon(version, champion.image)}
      alt={champion.name}
      draggable={false}
      style={style}
      className={`rounded-md border border-border object-cover ${className}`}
    />
  )
}

export function SectionTitle({ icon, children, right }: { icon?: ReactNode; children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h3 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
        {icon}
        {children}
      </h3>
      {right}
    </div>
  )
}
