import { useMemo } from 'react'
import { mainAccountId, matchesOf } from '../../shared/accounts'
import { goalProgress, goalTitle, suggestGoal } from '../../shared/goal'
import { recentLp } from '../../shared/rank'
import type { MatchRecord } from '../../shared/types'
import { useApp } from '../store/appStore'

export { PatchTile } from './PatchCard'

/** Quadros pequenos no canto da página inicial. */
const TILE = 'block w-full rounded-[11px] border border-border bg-base/85 px-3 py-2 text-left'
const Label = ({ children }: { children: React.ReactNode }) => <span className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-text/75">{children}</span>

/** PDL da conta principal, com as últimas 10 ranqueadas. */
export function RankTile({ matches }: { matches: MatchRecord[] }) {
  const data = useApp((s) => s.data)
  const setScreen = useApp((s) => s.setScreen)
  const lp = useMemo(() => {
    const id = data ? mainAccountId(data) : null
    return recentLp(matchesOf(matches, id, id))
  }, [matches, data])
  const line = useMemo(() => {
    if (!lp || lp.values.length < 2) return null
    const lo = Math.min(...lp.values)
    const span = Math.max(20, Math.max(...lp.values) - lo)
    return lp.values.map((v, i) => [4 + (i * 142) / (lp.values.length - 1), 36 - ((v - lo) / span) * 30])
  }, [lp])
  return (
    <button type="button" onClick={() => setScreen('history')} title="Abrir o Histórico" className={`${TILE} hover:border-gold/50`}>
      <span className="flex items-baseline justify-between gap-2">
        <Label>PDL{lp?.queue === 'FLEX' ? ' Flex' : ''}</Label>
        {lp && <span className={`text-[13px] font-semibold tabular-nums ${lp.delta > 0 ? 'text-positive' : lp.delta < 0 ? 'text-negative' : 'text-muted'}`}>{lp.delta > 0 ? '+' : lp.delta < 0 ? '−' : ''}{Math.abs(lp.delta)} em {lp.games} {lp.games === 1 ? 'jogo' : 'jogos'}</span>}
      </span>
      {lp ? (
        <span className="mt-0.5 flex items-center gap-3">
          <b className="shrink-0 whitespace-nowrap text-[19px] tabular-nums">{lp.rank} <span className="text-gold">{lp.lp}</span></b>
          {line && (
            <svg viewBox="0 0 150 40" className="h-10 min-w-0 flex-1" aria-hidden>
              <path d={line.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')} fill="none" stroke="var(--color-gold)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              <circle cx={line.at(-1)![0]} cy={line.at(-1)![1]} r={3.5} fill="var(--color-gold)" />
            </svg>
          )}
        </span>
      ) : (
        <span className="mt-0.5 block text-[12.5px] leading-snug text-muted">Aparece depois de uma ranqueada com o app aberto.</span>
      )}
    </button>
  )
}

/** Meta da semana: a atual ou a sugerida. */
export function GoalTile({ matches }: { matches: MatchRecord[] }) {
  const goal = useApp((s) => s.data?.goal ?? null)
  const csTarget = useApp((s) => s.data?.settings.csTarget ?? 7)
  const setScreen = useApp((s) => s.setScreen)
  const progress = useMemo(() => (goal ? goalProgress(goal, matches) : null), [goal, matches])
  const next = useMemo(() => (goal && !progress?.over ? null : suggestGoal(matches, csTarget)), [goal, progress, matches, csTarget])
  if (next)
    return (
      <div className={TILE}>
        <Label>Meta da semana</Label>
        <div className="mt-0.5 flex items-center gap-2 text-[13px] leading-tight">
          <span className="min-w-0 flex-1">{goalTitle(next)}</span>
          <button type="button" onClick={() => void window.companion.store.setGoal(next)} className="shrink-0 rounded-md border border-gold/50 px-2 py-1 font-semibold text-gold hover:bg-gold/10">Começar</button>
        </div>
      </div>
    )
  if (!goal || !progress) return null
  const n = progress.games.length
  return (
    <button type="button" onClick={() => setScreen('history')} title="Abrir o Histórico" className={`${TILE} hover:border-gold/50`}>
      <span className="flex items-baseline justify-between gap-2">
        <Label>Meta da semana</Label>
        <b className="text-[13px] tabular-nums">{progress.over ? 'encerrada' : n ? `${progress.met} de ${n}` : 'sem jogos'}</b>
      </span>
      <span className="mt-0.5 block text-[13px] leading-tight">{goalTitle(goal)}</span>
      <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-surface-2"><span className="block h-full rounded-full bg-gold" style={{ width: `${n ? (progress.met / n) * 100 : 0}%` }} /></span>
    </button>
  )
}
