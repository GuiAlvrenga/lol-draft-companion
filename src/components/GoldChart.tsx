import { useState } from 'react'
import type { MatchDetail } from '../../shared/types'
import { clock } from '../lib/format'

const W = 1140
const H = 260
const PAD = { l: 44, r: 14, t: 26, b: 24 }
const ME = '#b8901f'
const ENEMY = '#3987e5'

const k = (v: number) => (v >= 1000 ? `${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}k` : String(v))
const signed = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toLocaleString('pt-BR')}`

/** Ouro por minuto: o seu e o do oponente de rota, com as suas mortes marcadas. */
export function GoldChart({ detail, myName, enemyName }: { detail: MatchDetail; myName: string; enemyName: string | null }) {
  const [hover, setHover] = useState<number | null>(null)
  const g = detail.gold
  if (g.length < 2) return null
  const last = g[g.length - 1].min || 1
  const top = Math.max(...g.map((p) => Math.max(p.me, p.enemy ?? 0)), 1)
  const step = top > 12_000 ? 5000 : top > 7000 ? 2500 : 1000
  const max = Math.ceil(top / step) * step
  const x = (min: number) => PAD.l + (Math.min(min, last) * (W - PAD.l - PAD.r)) / last
  const y = (v: number) => H - PAD.b - (v * (H - PAD.t - PAD.b)) / max
  const line = (f: (p: (typeof g)[number]) => number | null) =>
    g
      .map((p) => ({ m: p.min, v: f(p) }))
      .filter((p): p is { m: number; v: number } => p.v !== null)
      .map((p, i) => `${i ? 'L' : 'M'}${x(p.m).toFixed(1)},${y(p.v).toFixed(1)}`)
      .join(' ')
  const goldAt = (sec: number) => {
    const i = Math.max(0, g.findIndex((p) => p.min * 60 >= sec))
    const b = g[i]
    const a = g[Math.max(0, i - 1)]
    const span = (b.min - a.min) * 60
    return span ? a.me + ((b.me - a.me) * (sec - a.min * 60)) / span : b.me
  }
  const hasEnemy = enemyName !== null && g.some((p) => p.enemy !== null)
  const h = hover !== null ? g[hover] : null
  const slot = (W - PAD.l - PAD.r) / (g.length - 1)
  const marks = hasEnemy ? [5, 10, 15, 20, 30].map((m) => g.find((p) => p.min === m)).filter((p): p is (typeof g)[number] => !!p && p.enemy !== null) : []

  return (
    <div>
      <div className="mb-1 flex flex-wrap items-center gap-x-4 text-[11.5px]">
        <Key color={ME}>{myName} (você)</Key>
        {hasEnemy && <Key color={ENEMY}>{enemyName}</Key>}
        {detail.deaths.length > 0 && (
          <span className="flex items-center gap-1.5 text-muted">
            <span className="font-bold text-negative">✕</span> suas mortes
          </span>
        )}
      </div>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Ouro por minuto" onMouseLeave={() => setHover(null)}>
          {Array.from({ length: Math.round(max / step) + 1 }, (_, i) => i * step).map((t) => (
            <g key={t}>
              <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="var(--color-border)" />
              <text x={PAD.l - 6} y={y(t) + 3.5} textAnchor="end" fontSize={10} fill="var(--color-muted)">
                {k(t)}
              </text>
            </g>
          ))}
          {g
            .filter((p) => p.min % 5 === 0)
            .map((p) => (
              <text key={p.min} x={x(p.min)} y={H - 7} textAnchor="middle" fontSize={10} fill="var(--color-muted)">
                {p.min}
              </text>
            ))}
          {hasEnemy && <path d={line((p) => p.enemy)} fill="none" stroke={ENEMY} strokeWidth={2} strokeLinejoin="round" />}
          <path d={line((p) => p.me)} fill="none" stroke={ME} strokeWidth={2} strokeLinejoin="round" />
          {h && <line x1={x(h.min)} x2={x(h.min)} y1={PAD.t} y2={H - PAD.b} stroke="var(--color-muted)" strokeDasharray="3 3" />}
          {detail.deaths.map((d) => {
            const cx = x(d.t / 60)
            const cy = y(goldAt(d.t))
            return (
              <g key={d.t}>
                <circle cx={cx} cy={cy} r={7} fill="var(--color-surface)" />
                <path d={`M${cx - 4},${cy - 4}l8,8M${cx + 4},${cy - 4}l-8,8`} stroke="var(--color-negative)" strokeWidth={2} strokeLinecap="round" />
              </g>
            )
          })}
          {g.map((p, i) => (
            <rect key={p.min} x={x(p.min) - slot / 2} y={0} width={slot} height={H} fill="transparent" onMouseEnter={() => setHover(i)} />
          ))}
        </svg>
        {h && (
          <div
            className="pointer-events-none absolute top-0 z-10 rounded-md border border-border bg-base px-2.5 py-1.5 text-[11.5px] tabular-nums shadow-lg"
            style={{ left: `${(x(h.min) / W) * 100}%`, transform: `translateX(${h.min > last / 2 ? 'calc(-100% - 10px)' : '10px'})` }}
          >
            <div className="font-semibold">{h.min} min</div>
            <div>Você: {h.me.toLocaleString('pt-BR')}</div>
            {hasEnemy && h.enemy !== null && (
              <>
                <div>
                  {enemyName}: {h.enemy.toLocaleString('pt-BR')}
                </div>
                <div className="text-muted">Diferença: {signed(h.me - h.enemy)}</div>
              </>
            )}
            {detail.deaths
              .filter((d) => Math.round(d.t / 60) === h.min)
              .map((d) => (
                <div key={d.t} className="text-negative">
                  Morte aos {clock(d.t)}
                </div>
              ))}
          </div>
        )}
      </div>
      {marks.length > 0 && (
        <div className="mt-1 flex flex-wrap gap-x-5 text-[11.5px] tabular-nums text-muted">
          <span>Diferença de ouro:</span>
          {marks.map((p) => (
            <span key={p.min}>
              {p.min} min <b className="text-text">{signed(p.me - p.enemy!)}</b>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

function Key({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-1.5 text-muted">
      <span className="h-[3px] w-4 rounded" style={{ background: color }} /> {children}
    </span>
  )
}
