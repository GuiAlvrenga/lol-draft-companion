import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { csPerMin } from '../../shared/analysis'
import { monthCalendar, queueOf, type QueueFilter } from '../../shared/calendar'
import type { MatchRecord } from '../../shared/types'
import { useApp } from '../store/appStore'
import { ChampionIcon } from './ui'

const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
const WEEK = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}`
const tone = (n: number) => (n > 0 ? 'text-positive' : n < 0 ? 'text-negative' : 'text-muted')

/** O mês dia a dia: vitórias, derrotas e PDL. Clicar no dia mostra as partidas; clicar na partida abre a análise. */
export function MatchCalendar({ matches, onOpen }: { matches: MatchRecord[]; onOpen: (m: MatchRecord) => void }) {
  const champs = useApp((s) => s.championsByKey)
  const now = new Date()
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() })
  const [queue, setQueue] = useState<QueueFilter>('ALL')
  const [champion, setChampion] = useState('')
  const [picked, setPicked] = useState<number | null>(now.getDate())

  const played = useMemo(() => [...new Set(matches.map((m) => m.championKey))].sort((a, b) => (champs[a]?.name ?? a).localeCompare(champs[b]?.name ?? b, 'pt-BR')), [matches, champs])
  const cal = useMemo(
    () => monthCalendar(matches.filter((m) => (queue === 'ALL' || queueOf(m) === queue) && (!champion || m.championKey === champion)), ym.y, ym.m),
    [matches, queue, champion, ym],
  )
  const move = (d: number) => {
    const t = new Date(ym.y, ym.m + d, 1)
    setYm({ y: t.getFullYear(), m: t.getMonth() })
    setPicked(null)
  }
  const atEnd = ym.y === now.getFullYear() && ym.m === now.getMonth()
  const day = picked !== null ? cal.days[picked - 1] : undefined
  const sr = day?.matches.filter((m) => (m.mode ?? 'SR') === 'SR' && m.lane !== 'UTILITY') ?? []
  const cpm = sr.length ? sr.reduce((a, m) => a + csPerMin(m), 0) / sr.length : null
  const select = 'rounded-md border border-border bg-base/60 px-2 py-1 text-[12px] outline-none focus:border-gold/50'

  return (
    <section className="col-span-2 rounded-xl border border-border bg-surface/60 p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2 text-[12px]">
        <button type="button" aria-label="Mês anterior" onClick={() => move(-1)} className="rounded p-1 text-gold hover:bg-gold/15">
          <ChevronLeft size={15} />
        </button>
        <h3 className="w-[140px] text-center text-[13px] font-semibold">
          {MONTHS[ym.m]} de {ym.y}
        </h3>
        <button type="button" aria-label="Próximo mês" disabled={atEnd} onClick={() => move(1)} className="rounded p-1 text-gold hover:bg-gold/15 disabled:opacity-30">
          <ChevronRight size={15} />
        </button>
        <span className="ml-2 tabular-nums text-muted">
          {cal.total.wins}V {cal.total.losses}D
          {cal.total.lp !== null && <b className={`ml-2 ${tone(cal.total.lp)}`}>{signed(cal.total.lp)} PDL</b>}
        </span>
        <span className="ml-auto flex gap-2">
          <select aria-label="Fila" value={queue} onChange={(e) => setQueue(e.target.value as QueueFilter)} className={select}>
            <option value="ALL">Todas as filas</option>
            <option value="SOLO">Solo/Duo</option>
            <option value="FLEX">Flex</option>
          </select>
          <select aria-label="Campeão" value={champion} onChange={(e) => setChampion(e.target.value)} className={select}>
            <option value="">Todos os campeões</option>
            {played.map((k) => (
              <option key={k} value={k}>
                {champs[k]?.name ?? k}
              </option>
            ))}
          </select>
        </span>
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {WEEK.map((w) => (
          <div key={w} className="text-center text-[10.5px] text-muted">
            {w}
          </div>
        ))}
        {Array.from({ length: cal.lead }, (_, i) => (
          <div key={`v${i}`} />
        ))}
        {cal.days.map((d) => {
          // Sem PDL conhecido, a cor vem das vitórias e derrotas.
          const score = d.lp ?? d.wins - d.losses
          const color = !d.matches.length ? 'border-border/60' : score > 0 ? 'border-positive/40 bg-positive/10' : score < 0 ? 'border-negative/40 bg-negative/10' : 'border-border bg-surface-2'
          return (
            <button
              key={d.day}
              type="button"
              disabled={!d.matches.length}
              onClick={() => setPicked(d.day)}
              className={`h-[58px] rounded-lg border px-2 py-1 text-left text-[10.5px] tabular-nums ${color} ${picked === d.day && d.matches.length ? 'outline outline-2 outline-gold' : ''}`}
            >
              <div className={d.matches.length ? '' : 'text-muted/50'}>{d.day}</div>
              {d.matches.length > 0 && (
                <>
                  <div className={`text-[12px] font-semibold ${d.lp !== null ? tone(d.lp) : 'text-text'}`}>{d.lp !== null ? `${signed(d.lp)} PDL` : `${d.wins}V ${d.losses}D`}</div>
                  {d.lp !== null && (
                    <div className="text-muted">
                      {d.wins}V {d.losses}D
                    </div>
                  )}
                </>
              )}
            </button>
          )
        })}
      </div>

      {day && day.matches.length > 0 && (
        <div className="mt-3 border-t border-border pt-3">
          <div className="mb-2 flex items-center text-[12px]">
            <b>
              {day.day} de {MONTHS[ym.m].toLowerCase()}
            </b>
            <span className="ml-auto tabular-nums text-muted">
              {day.wins}V {day.losses}D{day.lp !== null && ` • ${signed(day.lp)} PDL`}
              {cpm !== null && ` • ${cpm.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} CS/min`}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {day.matches.map((m) => (
              <button
                key={m.at}
                type="button"
                title="Ver a análise da partida"
                onClick={() => onOpen(m)}
                className="flex items-center gap-1.5 rounded-lg border border-border bg-base/40 px-2 py-1.5 text-[12px] hover:border-gold/50"
              >
                <ChampionIcon champion={champs[m.championKey]} size={24} />
                {m.enemyKey && (
                  <>
                    <span className="text-[10.5px] text-muted">vs</span>
                    <ChampionIcon champion={champs[m.enemyKey]} size={24} />
                  </>
                )}
                <span className={`font-semibold tabular-nums ${m.win === null ? 'text-muted' : m.win ? 'text-positive' : 'text-negative'}`}>
                  {typeof m.lp?.delta === 'number' ? signed(m.lp.delta) : m.win === null ? '—' : m.win ? 'Vitória' : 'Derrota'}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
