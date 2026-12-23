import { History, NotebookPen, Trash2, Trophy } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { MatchRecord } from '../../shared/types'
import { ChampionIcon } from '../components/ui'
import { laneLabel } from '../lib/format'
import { useApp } from '../store/appStore'

/** Pós-jogo e histórico: partidas registradas pelo overlay, WR por campeão e por matchup. */
export function HistoryScreen() {
  const { data, championsByKey, lastMatch, setScreen } = useApp()
  const history = data?.history ?? []
  const csTarget = data?.settings.csTarget ?? 7
  const [confirm, setConfirm] = useState(false)

  const byChampion = useMemo(() => aggregate(history, (h) => h.championKey), [history])
  const byMatchup = useMemo(() => aggregate(history.filter((h) => h.enemyKey), (h) => `${h.championKey}:${h.enemyKey}`), [history])

  return (
    <div className="h-full overflow-y-auto px-7 py-6">
      <div className="mb-5 flex items-center gap-3">
        <div>
          <h1 className="text-xl font-semibold">Histórico</h1>
          <p className="text-[12.5px] text-muted">Partidas de Summoner's Rift registradas pelo app enquanto ele estava aberto.</p>
        </div>
        {history.length > 0 && (
          <button
            type="button"
            onClick={() => (confirm ? (void window.companion.store.clearHistory(), setConfirm(false)) : setConfirm(true))}
            onBlur={() => setConfirm(false)}
            className="ml-auto flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-[12px] text-muted hover:border-negative/50 hover:text-negative"
          >
            <Trash2 size={13} /> {confirm ? 'Clique de novo para apagar' : 'Limpar histórico'}
          </button>
        )}
      </div>

      {lastMatch && <PostGame rec={lastMatch} csTarget={csTarget} onNote={() => setScreen('notes')} />}

      {history.length === 0 ? (
        <div className="grid place-items-center rounded-xl border border-dashed border-border py-16 text-center text-[13px] text-muted">
          <History className="mb-3 text-gold" size={24} strokeWidth={1.5} />
          Nenhuma partida ainda. Deixe o app aberto durante o jogo que ele registra sozinho.
        </div>
      ) : (
        <div className="grid grid-cols-[1fr_1fr] gap-4">
          <section className="rounded-xl border border-border bg-surface/60 p-4">
            <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Seu WR por campeão</h3>
            <StatTable rows={byChampion} render={(key) => <Champ k={key} />} />
          </section>
          <section className="rounded-xl border border-border bg-surface/60 p-4">
            <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Seu WR por matchup</h3>
            <StatTable
              rows={byMatchup}
              render={(key) => {
                const [a, e] = key.split(':')
                return (
                  <span className="flex items-center gap-1.5">
                    <Champ k={a} /> <span className="text-muted">vs</span> <Champ k={e} />
                  </span>
                )
              }}
            />
          </section>
          <section className="col-span-2 rounded-xl border border-border bg-surface/60 p-4">
            <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Últimas partidas</h3>
            <div className="divide-y divide-border">
              {history.slice(0, 40).map((h) => (
                <div key={h.at} className="flex items-center gap-3 py-2 text-[12.5px]">
                  <Result win={h.win} />
                  <ChampionIcon champion={championsByKey[h.championKey]} size={28} />
                  <span className="w-[150px] truncate">
                    {championsByKey[h.championKey]?.name ?? h.championKey}
                    {h.enemyKey && <span className="text-muted"> vs {championsByKey[h.enemyKey]?.name ?? '?'}</span>}
                  </span>
                  <span className="w-[40px] text-muted">{h.lane ? laneLabel[h.lane] : ''}</span>
                  <span className="w-[70px] tabular-nums">
                    {h.kills}/{h.deaths}/{h.assists}
                  </span>
                  <span className="w-[110px] tabular-nums text-muted">
                    {h.cs} CS ({csPerMin(h).toFixed(1)}/min)
                  </span>
                  <span className="w-[60px] tabular-nums text-muted">{Math.round(h.durationSec / 60)} min</span>
                  <span className="min-w-0 flex-1 truncate text-muted">{h.buildLabel ? `Build: ${h.buildLabel}` : ''}</span>
                  <span className="text-[11px] text-muted">{new Date(h.at).toLocaleDateString('pt-BR')}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

function PostGame({ rec, csTarget, onNote }: { rec: MatchRecord; csTarget: number; onNote: () => void }) {
  const champs = useApp((s) => s.championsByKey)
  const notes = useApp((s) => s.data?.matchupNotes ?? {})
  const cpm = csPerMin(rec)
  const kda = rec.deaths ? (rec.kills + rec.assists) / rec.deaths : rec.kills + rec.assists
  const note = rec.enemyKey ? notes[`${rec.championKey}:${rec.enemyKey}`] : undefined
  return (
    <section className="mb-5 flex items-center gap-5 rounded-xl border border-gold/40 bg-gold/[0.05] p-4">
      <ChampionIcon champion={champs[rec.championKey]} size={56} />
      <div className="min-w-0">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-gold">
          <Trophy size={13} /> Resumo da última partida
        </div>
        <div className="text-[17px] font-semibold">
          {champs[rec.championKey]?.name ?? rec.championKey}
          {rec.enemyKey && <span className="font-normal text-muted"> vs {champs[rec.enemyKey]?.name ?? '?'}</span>} <Result win={rec.win} />
        </div>
        <div className="mt-1 flex flex-wrap gap-x-4 text-[12.5px] tabular-nums">
          <span>
            KDA {rec.kills}/{rec.deaths}/{rec.assists} <span className="text-muted">({kda.toFixed(1)})</span>
          </span>
          <span className={cpm >= csTarget ? 'text-positive' : 'text-negative'}>
            {cpm.toFixed(1)} CS/min <span className="text-muted">(meta {csTarget})</span>
          </span>
          <span className="text-muted">{Math.round(rec.durationSec / 60)} min</span>
          {rec.buildLabel && <span className="text-muted">Build: {rec.buildLabel}</span>}
        </div>
      </div>
      {rec.enemyKey && (
        <button type="button" onClick={onNote} className="ml-auto flex shrink-0 items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-[12px] hover:border-gold/50">
          <NotebookPen size={13} /> {note ? 'Ver nota da matchup' : 'Anotar algo da matchup'}
        </button>
      )}
    </section>
  )
}

function Result({ win }: { win: boolean | null }) {
  if (win === null) return <span className="rounded border border-border px-1.5 text-[10.5px] text-muted">—</span>
  return win ? (
    <span className="rounded border border-positive/40 bg-positive/10 px-1.5 text-[10.5px] font-semibold text-positive">Vitória</span>
  ) : (
    <span className="rounded border border-negative/40 bg-negative/10 px-1.5 text-[10.5px] font-semibold text-negative">Derrota</span>
  )
}

function Champ({ k }: { k: string }) {
  const c = useApp((s) => s.championsByKey[k])
  return (
    <span className="flex items-center gap-1.5">
      <ChampionIcon champion={c} size={20} /> {c?.name ?? k}
    </span>
  )
}

type Row = { key: string; games: number; wins: number; known: number }

function aggregate(history: MatchRecord[], keyOf: (h: MatchRecord) => string): Row[] {
  const m = new Map<string, Row>()
  for (const h of history) {
    const k = keyOf(h)
    const r = m.get(k) ?? { key: k, games: 0, wins: 0, known: 0 }
    r.games++
    if (h.win !== null) {
      r.known++
      if (h.win) r.wins++
    }
    m.set(k, r)
  }
  return [...m.values()].sort((a, b) => b.games - a.games).slice(0, 12)
}

function StatTable({ rows, render }: { rows: Row[]; render: (key: string) => React.ReactNode }) {
  if (!rows.length) return <p className="text-[12px] text-muted">Sem dados ainda.</p>
  return (
    <div className="space-y-1.5">
      {rows.map((r) => {
        const wr = r.known ? Math.round((r.wins / r.known) * 100) : null
        return (
          <div key={r.key} className="flex items-center gap-3 text-[12.5px]">
            <span className="min-w-0 flex-1 truncate">{render(r.key)}</span>
            <span className="w-[60px] text-right tabular-nums text-muted">{r.games} jogos</span>
            <span className={`w-[44px] text-right font-semibold tabular-nums ${wr === null ? 'text-muted' : wr >= 52 ? 'text-positive' : wr <= 48 ? 'text-negative' : 'text-gold'}`}>
              {wr === null ? '—' : `${wr}%`}
            </span>
          </div>
        )
      })}
    </div>
  )
}

function csPerMin(h: MatchRecord): number {
  return h.durationSec ? h.cs / (h.durationSec / 60) : 0
}
