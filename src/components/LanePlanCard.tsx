import { Map as MapIcon, Zap } from 'lucide-react'
import type { ChampionSummary, LanePhase, LanePlan } from '../../shared/types'
import { dec } from '../lib/format'
import { useApp } from '../store/appStore'

const EDGE_STYLE: Record<NonNullable<LanePhase['edge']>, string> = {
  me: 'border-positive/50 bg-positive/10 text-positive',
  enemy: 'border-negative/50 bg-negative/10 text-negative',
  even: 'border-gold/40 bg-gold/10 text-gold',
}

function edgeText(edge: LanePhase['edge'], enemy: string): string {
  if (edge === 'me') return 'Você'
  if (edge === 'enemy') return enemy
  if (edge === 'even') return 'Equilibrado'
  return 'Poucos jogos'
}

/** Plano da lane: quem é mais forte cedo, no meio e no fim, e os power spikes de cada um. */
export function LanePlanCard({ plan, myKey, compact = false, slim = false, champs: given }: { plan: LanePlan; myKey: string; compact?: boolean; /** Coluna estreita do Draft travado. */ slim?: boolean; champs?: Record<string, ChampionSummary> }) {
  const fromStore = useApp((s) => s.championsByKey)
  const champs = given ?? fromStore
  const me = champs[myKey]?.name ?? 'Você'
  const enemy = champs[plan.enemyKey]?.name ?? 'Oponente'

  if (compact) {
    return (
      <div className="space-y-1.5">
        <div className="grid grid-cols-3 gap-1">
          {plan.phases.map((p) => (
            <div key={p.id} className={`rounded border px-1.5 py-1 text-center ${p.edge ? EDGE_STYLE[p.edge] : 'border-border text-muted'}`}>
              <div className="text-[9.5px] uppercase tracking-wide opacity-80">{p.label.split(' ')[0]}</div>
              <div className="truncate text-[11px] font-semibold">{edgeText(p.edge, enemy)}</div>
            </div>
          ))}
        </div>
        <p className="text-[11px] leading-snug text-muted">{plan.tip}</p>
      </div>
    )
  }

  if (slim) {
    return (
      <div className="@container rounded-xl border border-border bg-surface/60 p-3">
        <div className="mb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-gold">
          <MapIcon size={13} /> Plano da lane
          <span className="ml-auto font-normal normal-case tracking-normal text-muted">{plan.games.toLocaleString('pt-BR')} jogos</span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {plan.phases.map((p) => (
            <div key={p.id} className={`min-w-0 rounded-lg border px-2 py-1 ${p.edge ? EDGE_STYLE[p.edge] : 'border-border text-muted'}`}>
              <div className="truncate text-[11px] opacity-85" title={p.label}>{p.label.split(' (')[0]}<span className="hidden @[380px]:inline"> ({p.label.split(' (')[1]}</span></div>
              <div className="flex items-baseline justify-between gap-1 text-[13px] font-semibold">
                <span className="truncate">{p.edge === 'me' ? me : edgeText(p.edge, enemy)}</span>
                {p.wr !== null && <span className="text-[11.5px] tabular-nums">{dec(p.wr)}%</span>}
              </div>
            </div>
          ))}
        </div>
        <p className="mt-2 text-[12.5px] leading-snug">{plan.tip}</p>
        <div className="mt-2 grid grid-cols-2 gap-3 border-t border-border pt-2 text-[12px] leading-snug">
          <Spikes title={`Spikes: ${me}`} list={plan.spikes.me} tone="text-gold" />
          <Spikes title={`Spikes: ${enemy}`} list={plan.spikes.enemy} tone="text-negative/90" />
        </div>
      </div>
    )
  }

  return (
    <div className="rounded-xl border border-border bg-surface/60 p-4">
      <div className="mb-3 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
        <MapIcon size={13} /> Plano da Lane
        <span className="ml-auto font-normal normal-case tracking-normal">{plan.games.toLocaleString('pt-BR')} jogos dessa matchup</span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {plan.phases.map((p) => (
          <div key={p.id} className={`rounded-lg border px-3 py-2 ${p.edge ? EDGE_STYLE[p.edge] : 'border-border text-muted'}`}>
            <div className="text-[10.5px] uppercase tracking-wide opacity-80">{p.label}</div>
            <div className="mt-0.5 flex items-baseline justify-between gap-2">
              <span className="text-[13.5px] font-semibold">{p.edge === 'me' ? `${me} mais forte` : p.edge === 'enemy' ? `${enemy} mais forte` : edgeText(p.edge, enemy)}</span>
              {p.wr !== null && <span className="text-[12px] tabular-nums opacity-90">{dec(p.wr)}%</span>}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-[12.5px] leading-relaxed">{plan.tip}</p>
      <div className="mt-3 grid grid-cols-2 gap-3 text-[12px]">
        <Spikes title={`Power spikes de ${me}`} list={plan.spikes.me} tone="text-gold" />
        <Spikes title={`Power spikes de ${enemy}`} list={plan.spikes.enemy} tone="text-negative/90" />
      </div>
    </div>
  )
}

function Spikes({ title, list, tone }: { title: string; list: string[]; tone: string }) {
  return (
    <div>
      <div className={`mb-1 flex items-center gap-1 text-[11px] font-semibold ${tone}`}>
        <Zap size={11} /> {title}
      </div>
      <ul className="space-y-0.5 text-muted">
        {list.map((s) => (
          <li key={s}>• {s}</li>
        ))}
      </ul>
    </div>
  )
}
