import { Check, Target, X } from 'lucide-react'
import { useMemo } from 'react'
import { goalProgress, goalTitle, suggestGoal } from '../../shared/goal'
import type { MatchRecord } from '../../shared/types'
import { useApp } from '../store/appStore'

/** Meta da semana: um alvo só, conferido sozinho em cada partida. */
export function WeeklyGoalCard({ matches }: { matches: MatchRecord[] }) {
  const goal = useApp((s) => s.data?.goal ?? null)
  const csTarget = useApp((s) => s.data?.settings.csTarget ?? 7)
  const progress = useMemo(() => (goal ? goalProgress(goal, matches) : null), [goal, matches])
  const suggestion = useMemo(() => suggestGoal(matches, csTarget), [matches, csTarget])
  const active = goal && progress && !progress.over
  if (!goal && !suggestion) return null
  const next = suggestion && (!goal || progress?.over) ? suggestion : null

  return (
    <section className="mb-5 rounded-xl border border-border bg-surface/60 p-4">
      <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
        <Target size={13} className="text-gold" /> Meta da semana
        {goal && (
          <button type="button" onClick={() => void window.companion.store.setGoal(null)} className="ml-auto font-normal normal-case tracking-normal hover:text-text">
            Tirar meta
          </button>
        )}
      </div>
      {goal && progress && (
        <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2">
          <div>
            <div className="text-[15px] font-semibold">{goalTitle(goal)}</div>
            <div className="text-[12px] text-muted">
              {progress.games.length
                ? `Cumpriu em ${progress.met} de ${progress.games.length} ${progress.games.length === 1 ? 'partida' : 'partidas'}`
                : 'Nenhuma partida contou ainda'}
              {active ? ` • ${progress.daysLeft === 1 ? 'último dia' : `faltam ${progress.daysLeft} dias`}` : ' • semana encerrada'}
            </div>
          </div>
          <div className="flex flex-wrap gap-1">
            {progress.games.slice(-20).map((g) => (
              <span
                key={g.at}
                title={`${new Date(g.at).toLocaleDateString('pt-BR')}: ${g.met ? 'cumpriu' : 'não cumpriu'}`}
                className={`grid h-6 w-6 place-items-center rounded border ${g.met ? 'border-positive/50 bg-positive/10 text-positive' : 'border-negative/40 bg-negative/10 text-negative'}`}
              >
                {g.met ? <Check size={13} /> : <X size={13} />}
              </span>
            ))}
          </div>
        </div>
      )}
      {next && (
        <div className={`flex items-center gap-3 text-[12.5px] ${goal ? 'mt-3 border-t border-border pt-3' : 'mt-2'}`}>
          <span>
            <b>{goalTitle(next)}</b> <span className="text-muted">é o que mais apareceu para melhorar nas suas últimas partidas.</span>
          </span>
          <button type="button" onClick={() => void window.companion.store.setGoal(next)} className="ml-auto shrink-0 rounded-md bg-gold px-3 py-1.5 font-semibold text-base hover:brightness-110">
            Começar
          </button>
        </div>
      )}
    </section>
  )
}
