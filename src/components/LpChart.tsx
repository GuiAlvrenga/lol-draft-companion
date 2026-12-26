import { useMemo, useState } from 'react'
import type { MatchRecord } from '../../shared/types'
import { ladderLabel, lpByDay } from '../../shared/rank'

const W = 760
const H = 190
const PAD = { l: 96, r: 16, t: 14, b: 26 }

/** Gráfico de linha (uma série) da evolução de PDL, com tooltip por dia. */
export function LpChart({ history }: { history: MatchRecord[] }) {
  const hasFlex = history.some((h) => h.lp?.queue === 'FLEX' && h.lp.after)
  const [queue, setQueue] = useState<'SOLO' | 'FLEX'>('SOLO')
  const days = useMemo(() => lpByDay(history, queue), [history, queue])
  const [hover, setHover] = useState<number | null>(null)

  const header = (
    <div className="mb-3 flex items-center gap-2">
      <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Evolução de PDL</h3>
      {hasFlex && (
        <div className="ml-auto flex rounded-md border border-border text-[11px]">
          {(['SOLO', 'FLEX'] as const).map((q) => (
            <button key={q} type="button" onClick={() => setQueue(q)} className={`px-2 py-0.5 ${queue === q ? 'bg-gold/15 text-gold' : 'text-muted hover:text-text'}`}>
              {q === 'SOLO' ? 'Solo/Duo' : 'Flex'}
            </button>
          ))}
        </div>
      )}
    </div>
  )

  if (days.length === 0) {
    return (
      <section className="rounded-xl border border-border bg-surface/60 p-4">
        {header}
        <p className="text-[12.5px] text-muted">Jogue uma ranqueada com o app aberto: o PDL de cada partida entra aqui, com um ponto por dia.</p>
      </section>
    )
  }

  const values = days.map((d) => d.value)
  let lo = Math.min(...values)
  let hi = Math.max(...values)
  if (hi - lo < 60) {
    const mid = (hi + lo) / 2
    lo = mid - 30
    hi = mid + 30
  }
  const pad = (hi - lo) * 0.12
  lo -= pad
  hi += pad
  const x = (i: number) => (days.length === 1 ? (PAD.l + W - PAD.r) / 2 : PAD.l + (i * (W - PAD.l - PAD.r)) / (days.length - 1))
  const y = (v: number) => PAD.t + ((hi - v) * (H - PAD.t - PAD.b)) / (hi - lo)
  const path = days.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join(' ')
  const ticks = [lo + pad, (lo + hi) / 2, hi - pad].map(Math.round)
  const total = days.reduce((a, d) => a + d.delta, 0)
  const h = hover !== null ? days[hover] : null

  return (
    <section className="rounded-xl border border-border bg-surface/60 p-4">
      {header}
      <div className="mb-2 flex items-baseline gap-3 text-[12.5px]">
        <span className="font-semibold">{days.at(-1)!.rank}</span>
        <span className={`tabular-nums ${total > 0 ? 'text-positive' : total < 0 ? 'text-negative' : 'text-muted'}`}>
          {total > 0 ? '+' : ''}
          {total} PDL em {days.length} {days.length === 1 ? 'dia' : 'dias'}
        </span>
      </div>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Evolução de PDL por dia" onMouseLeave={() => setHover(null)}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="var(--color-border)" strokeWidth={1} />
              <text x={PAD.l - 6} y={y(t) + 3.5} textAnchor="end" fontSize={14} fill="var(--color-muted)">
                {ladderLabel(t)}
              </text>
            </g>
          ))}
          <path d={path} fill="none" stroke="var(--color-gold)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {h && <line x1={x(hover!)} x2={x(hover!)} y1={PAD.t} y2={H - PAD.b} stroke="var(--color-muted)" strokeWidth={1} strokeDasharray="3 3" />}
          {days.map((d, i) => (
            <g key={d.day}>
              <circle cx={x(i)} cy={y(d.value)} r={hover === i ? 5 : 4} fill="var(--color-gold)" stroke="var(--color-surface)" strokeWidth={2} />
              {(i === 0 || i === days.length - 1 || days.length <= 8) && (
                <text x={x(i)} y={H - 8} textAnchor={i > 0 && i === days.length - 1 ? 'end' : 'middle'} fontSize={14} fill="var(--color-muted)">
                  {d.label}
                </text>
              )}
              {/* Área de hover maior que o ponto. */}
              <rect
                x={x(i) - Math.max(12, (W - PAD.l - PAD.r) / Math.max(1, days.length - 1) / 2)}
                y={PAD.t}
                width={Math.max(24, (W - PAD.l - PAD.r) / Math.max(1, days.length - 1))}
                height={H - PAD.t - PAD.b}
                fill="transparent"
                onMouseEnter={() => setHover(i)}
              />
            </g>
          ))}
        </svg>
        {h && (
          <div
            className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-md border border-border bg-base px-2.5 py-1.5 text-[11.5px] shadow-lg"
            style={{ left: `${(x(hover!) / W) * 100}%`, top: 0 }}
          >
            <div className="font-semibold">{h.label}</div>
            <div>{h.rank}</div>
            <div className="text-muted">
              {h.delta > 0 ? '+' : ''}
              {h.delta} PDL • {h.games} {h.games === 1 ? 'partida' : 'partidas'}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
