import { ArrowDown, ArrowUp, Check, History, NotebookPen, Trash2, Trophy } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { MatchRecord } from '../../shared/types'
import { rankLabel } from '../../shared/rank'
import { LpChart } from '../components/LpChart'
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
          <p className="text-[12.5px] text-muted">Partidas registradas pelo app enquanto ele estava aberto (Summoner's Rift, ARAM e Arena).</p>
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

      {lastMatch && <PostGame rec={history.find((h) => h.at === lastMatch.at) ?? lastMatch} history={history} csTarget={csTarget} onNote={() => setScreen('notes')} />}

      {history.length === 0 ? (
        <div className="grid place-items-center rounded-xl border border-dashed border-border py-16 text-center text-[13px] text-muted">
          <History className="mb-3 text-gold" size={24} strokeWidth={1.5} />
          Nenhuma partida ainda. Deixe o app aberto durante o jogo que ele registra sozinho.
        </div>
      ) : (
        <div className="grid grid-cols-[1fr_1fr] gap-4">
          <LpChart history={history} />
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
                  <span className="w-[70px] tabular-nums">
                    {h.mode && h.mode !== 'SR' ? (
                      <span className="text-[11px] text-sky-300">{h.mode === 'ARAM' ? 'ARAM' : 'Arena'}</span>
                    ) : (
                      <LpDelta rec={h} />
                    )}
                  </span>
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

type Metric = { label: string; value: number | null; avg: number | null; better: 'up' | 'down'; fmt: (v: number) => string }

/** Média das outras partidas: do mesmo campeão se houver 3+, senão de todas (mesmo modo). */
function baseline(rec: MatchRecord, history: MatchRecord[]): { list: MatchRecord[]; label: string } {
  const others = history.filter((h) => h.at !== rec.at && (h.mode ?? 'SR') === (rec.mode ?? 'SR'))
  const same = others.filter((h) => h.championKey === rec.championKey)
  return same.length >= 3 ? { list: same, label: 'sua média no campeão' } : { list: others, label: 'sua média' }
}

function avgOf(list: MatchRecord[], f: (h: MatchRecord) => number | null | undefined): number | null {
  const vals = list.map(f).filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null
}

function kdaOf(h: MatchRecord): number {
  return h.deaths ? (h.kills + h.assists) / h.deaths : h.kills + h.assists
}

function PostGame({ rec, history, csTarget, onNote }: { rec: MatchRecord; history: MatchRecord[]; csTarget: number; onNote: () => void }) {
  const champs = useApp((s) => s.championsByKey)
  const notes = useApp((s) => s.data?.matchupNotes ?? {})
  const setNote = useApp((s) => s.setNote)
  const [draft, setDraft] = useState('')
  const [saved, setSaved] = useState(false)
  const cpm = csPerMin(rec)
  const kda = kdaOf(rec)
  const noteKey = rec.enemyKey ? `${rec.championKey}:${rec.enemyKey}` : null
  const note = noteKey ? notes[noteKey] : undefined
  const enemyName = rec.enemyKey ? (champs[rec.enemyKey]?.name ?? '?') : null
  const base = baseline(rec, history)
  const sr = (rec.mode ?? 'SR') === 'SR'
  const gold = (v: number) => `${v > 0 ? '+' : ''}${Math.round(v).toLocaleString('pt-BR')}`
  const metrics: Metric[] = [
    { label: 'CS/min', value: cpm, avg: avgOf(base.list, csPerMin), better: 'up', fmt: (v) => v.toFixed(1) },
    { label: 'KDA', value: kda, avg: avgOf(base.list, kdaOf), better: 'up', fmt: (v) => v.toFixed(1) },
    ...(sr
      ? ([
          { label: 'CS aos 10 min', value: rec.cs10 ?? null, avg: avgOf(base.list, (h) => h.cs10), better: 'up', fmt: (v: number) => String(Math.round(v)) },
          { label: 'Mortes até 10 min', value: rec.deaths10 ?? null, avg: avgOf(base.list, (h) => h.deaths10), better: 'down', fmt: (v: number) => v.toFixed(v % 1 ? 1 : 0) },
          { label: 'Ouro vs oponente (10 min)', value: rec.goldDiff10 ?? null, avg: avgOf(base.list, (h) => h.goldDiff10), better: 'up', fmt: gold },
          { label: 'Ouro vs oponente (fim)', value: rec.goldDiff ?? null, avg: avgOf(base.list, (h) => h.goldDiff), better: 'up', fmt: gold },
        ] as Metric[])
      : []),
  ]

  const saveNote = async () => {
    if (!noteKey || !draft.trim()) return
    const line = `• ${new Date(rec.at).toLocaleDateString('pt-BR')}: ${draft.trim()}`
    await setNote(noteKey, note ? `${note.trimEnd()}\n${line}` : line)
    setDraft('')
    setSaved(true)
  }

  return (
    <section className="mb-5 rounded-xl border border-gold/40 bg-gold/[0.05] p-4">
      <div className="flex items-center gap-5">
        <ChampionIcon champion={champs[rec.championKey]} size={56} />
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-gold">
            <Trophy size={13} /> Resumo da última partida
            {rec.mode && rec.mode !== 'SR' && <span className="text-sky-300">• {rec.mode === 'ARAM' ? 'ARAM' : 'Arena'}</span>}
          </div>
          <div className="text-[17px] font-semibold">
            {champs[rec.championKey]?.name ?? rec.championKey}
            {enemyName && <span className="font-normal text-muted"> vs {enemyName}</span>} <Result win={rec.win} />
          </div>
          <div className="mt-1 flex flex-wrap gap-x-4 text-[12.5px] tabular-nums">
            <span>
              KDA {rec.kills}/{rec.deaths}/{rec.assists}
            </span>
            <span className="text-muted">{Math.round(rec.durationSec / 60)} min</span>
            {rec.buildLabel && <span className="text-muted">Build: {rec.buildLabel}</span>}
          </div>
        </div>
        {rec.lp && (
          <div className="ml-auto text-right">
            <div className="text-[11px] uppercase tracking-wider text-muted">{rec.lp.queue === 'SOLO' ? 'Solo/Duo' : 'Flex'}</div>
            {rec.lp.after ? (
              <>
                <div className={`text-[20px] font-semibold tabular-nums ${(rec.lp.delta ?? 0) > 0 ? 'text-positive' : (rec.lp.delta ?? 0) < 0 ? 'text-negative' : 'text-muted'}`}>
                  {(rec.lp.delta ?? 0) > 0 ? '+' : ''}
                  {rec.lp.delta ?? '?'} PDL
                </div>
                <div className="text-[11.5px] text-muted">{rankLabel(rec.lp.after)}</div>
              </>
            ) : (
              <div className="text-[12px] text-muted">Atualizando o PDL…</div>
            )}
          </div>
        )}
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2">
        {metrics.map((m) => (
          <MetricBox key={m.label} m={m} csTarget={m.label === 'CS/min' ? csTarget : null} />
        ))}
      </div>
      <p className="mt-1.5 text-[11px] text-muted">
        Comparado com {base.list.length ? `${base.label} (${base.list.length} ${base.list.length === 1 ? 'partida' : 'partidas'})` : 'nada ainda: é a sua primeira partida registrada'}. O ouro conta o valor dos itens (a API do jogo não mostra o ouro dos outros).
      </p>

      {noteKey && (
        <div className="mt-4 rounded-lg border border-border bg-base/40 p-3">
          <div className="mb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
            <NotebookPen size={12} /> O que você aprendeu contra {enemyName}?
            <button type="button" onClick={onNote} className="ml-auto font-normal normal-case tracking-normal text-gold hover:brightness-125">
              {note ? 'Ver nota completa' : 'Abrir notas'}
            </button>
          </div>
          <div className="flex gap-2">
            <input
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value)
                setSaved(false)
              }}
              onKeyDown={(e) => e.key === 'Enter' && void saveNote()}
              placeholder={`Ex.: "${enemyName} ganha trocas no nível 2; esperar o nível 3"`}
              className="min-w-0 flex-1 rounded-md border border-border bg-base/60 px-2.5 py-1.5 text-[12.5px] outline-none focus:border-gold/50"
            />
            <button
              type="button"
              disabled={!draft.trim()}
              onClick={() => void saveNote()}
              className="rounded-md bg-gold px-3 py-1.5 text-[12.5px] font-semibold text-base hover:brightness-110 disabled:opacity-40"
            >
              Salvar
            </button>
          </div>
          {saved ? (
            <p className="mt-1.5 flex items-center gap-1 text-[11.5px] text-positive">
              <Check size={12} /> Salvo. Aparece de novo no Draft e no overlay quando você pegar essa matchup.
            </p>
          ) : (
            note && <p className="mt-1.5 line-clamp-2 whitespace-pre-line text-[11.5px] text-muted">Já anotado: {note}</p>
          )}
        </div>
      )}
    </section>
  )
}

function MetricBox({ m, csTarget }: { m: Metric; csTarget: number | null }) {
  const diff = m.value !== null && m.avg !== null ? m.value - m.avg : null
  const good = diff === null || Math.abs(diff) < 1e-9 ? null : m.better === 'up' ? diff > 0 : diff < 0
  return (
    <div className="rounded-lg border border-border bg-surface/60 px-3 py-2">
      <div className="text-[10.5px] uppercase tracking-wide text-muted">{m.label}</div>
      <div className="flex items-baseline gap-2">
        <span className="text-[16px] font-semibold tabular-nums">{m.value === null ? '—' : m.fmt(m.value)}</span>
        {good !== null && (
          <span className={`flex items-center text-[11px] ${good ? 'text-positive' : 'text-negative'}`}>
            {(m.better === 'up') === good ? <ArrowUp size={11} /> : <ArrowDown size={11} />}
            {good ? 'melhor' : 'pior'}
          </span>
        )}
      </div>
      <div className="text-[11px] tabular-nums text-muted">
        {m.avg !== null ? `média ${m.fmt(m.avg)}` : m.value === null ? 'partida curta ou sem oponente' : 'sem média ainda'}
        {csTarget !== null && ` • meta ${csTarget}`}
      </div>
    </div>
  )
}

function LpDelta({ rec }: { rec: MatchRecord }) {
  if (!rec.lp) return null
  if (rec.lp.delta === null) return <span className="text-[11px] text-muted">PDL…</span>
  const d = rec.lp.delta
  return <span className={`text-[12px] font-semibold ${d > 0 ? 'text-positive' : d < 0 ? 'text-negative' : 'text-muted'}`}>{`${d > 0 ? '+' : ''}${d} PDL`}</span>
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
