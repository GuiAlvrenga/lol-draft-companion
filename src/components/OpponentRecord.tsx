import type { PersonalVs } from '../../shared/types'
import { useApp } from '../store/appStore'
import { ChampionIcon } from './ui'

/** O seu desempenho contra o campeão que deve ser o seu oponente (só as suas partidas, nada sobre o jogador). */
export function OpponentRecord({ record: r, note }: { record: PersonalVs; note: string | null }) {
  const champ = useApp((s) => s.championsByKey[r.enemyKey])
  const text = useApp((s) => (note ? s.data?.matchupNotes[note] : undefined))
  const good = r.games >= 3 && r.wins / r.games >= 0.6
  const tag = r.hard ? 'te dá trabalho' : good ? 'você vai bem contra' : null
  const n1 = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
  const stats = [
    r.deaths10 !== null && { v: n1(r.deaths10), l: 'mortes até 10 min', bad: r.deaths10 >= 2 },
    r.goldDiff10 !== null && { v: `${r.goldDiff10 < 0 ? '−' : '+'}${Math.abs(Math.round(r.goldDiff10)).toLocaleString('pt-BR')}`, l: 'ouro aos 10 min', bad: r.goldDiff10 <= -300 },
    r.cs10 !== null && { v: String(Math.round(r.cs10)), l: 'CS aos 10 min', bad: false },
  ].filter((x): x is { v: string; l: string; bad: boolean } => Boolean(x))

  return (
    <div className={`rounded-xl border bg-surface/60 p-3.5 ${r.hard ? 'border-negative/50' : 'border-border'}`}>
      <div className="flex flex-wrap items-center gap-3">
        <ChampionIcon champion={champ} size={40} />
        <div className="min-w-0">
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Seu provável oponente</div>
          <div className="flex items-center gap-2 text-[14.5px] font-semibold">
            {champ?.name ?? '?'}
            {tag && <span className={`rounded border px-1.5 text-[10.5px] ${r.hard ? 'border-negative/40 bg-negative/10 text-negative' : 'border-positive/40 bg-positive/10 text-positive'}`}>{tag}</span>}
          </div>
          <div className="text-[12px] text-muted">
            Você ganhou {r.wins} de {r.games} contra
          </div>
        </div>
        <div className="ml-auto flex gap-2">
          {stats.map((s) => (
            <div key={s.l} className="rounded-lg border border-border bg-base/40 px-3 py-1.5 text-center">
              <div className={`text-[14px] font-semibold tabular-nums ${s.bad ? 'text-negative' : ''}`}>{s.v}</div>
              <div className="text-[10.5px] text-muted">{s.l}</div>
            </div>
          ))}
        </div>
      </div>
      {(r.winBuild || text) && (
        <div className="mt-2.5 space-y-1 border-t border-border pt-2 text-[12px]">
          {r.winBuild && (
            <div>
              <span className="text-gold">Sua última vitória foi com:</span> {r.winBuild}
            </div>
          )}
          {text && (
            <div className="line-clamp-2 whitespace-pre-line">
              <span className="text-gold">Sua nota:</span> {text}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
