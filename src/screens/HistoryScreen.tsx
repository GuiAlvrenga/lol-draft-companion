import { ArrowDown, ArrowUp, Check, History, NotebookPen, Trash2, Trophy } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { analyzeMatch, avgOf, baseline, csPerMin, kdaOf } from '../../shared/analysis'
import { mainAccountId, matchesOf } from '../../shared/accounts'
import { mergeMatches } from '../../shared/personal'
import type { MatchRecord } from '../../shared/types'
import { rankLabel } from '../../shared/rank'
import { AccountBar } from '../components/AccountBar'
import { LpChart } from '../components/LpChart'
import { MatchAnalysisCard } from '../components/MatchAnalysisCard'
import { MatchCalendar } from '../components/MatchCalendar'
import { MatchXray } from '../components/MatchXray'
import { WeeklyGoalCard } from '../components/WeeklyGoalCard'
import { ItemIcon } from '../components/build'
import { ChampionIcon } from '../components/ui'
import { dec, laneLabel } from '../lib/format'
import { useApp } from '../store/appStore'
import { stackDef, stackTargets, targetAt } from '../../shared/stackTargets'

/** Pós-jogo e histórico: partidas registradas pelo overlay, WR por campeão e por matchup. */
export function HistoryScreen() {
  const { data, championsByKey, lastMatch, setScreen, openChampion } = useApp()
  const history = data?.history ?? []
  const csTarget = data?.settings.csTarget ?? 7
  const [tab, setTab] = useState<HistoryTab>('list')
  const [confirm, setConfirm] = useState(false)
  // Partida aberta pelo calendário ou pela lista; sem nenhuma, mostra a que acabou agora.
  const [opened, setOpened] = useState<number | null>(null)
  const top = useRef<HTMLDivElement>(null)
  const all = useMemo(() => mergeMatches(history, data?.imported ?? []), [history, data?.imported])
  const accounts = data?.accounts ?? []
  const mainId = data ? mainAccountId(data) : null
  // Conta mostrada no calendário e no PDL (null = a principal).
  const [picked, setPicked] = useState<string | null>(null)
  const viewId = accounts.some((a) => a.id === picked) ? picked : mainId
  const counted = useMemo(() => matchesOf(all, viewId, mainId), [all, viewId, mainId])
  const shown = (opened !== null ? all.find((h) => h.at === opened) : undefined) ?? (lastMatch ? (all.find((h) => h.at === lastMatch.at) ?? lastMatch) : null)
  const isLast = shown !== null && shown.at === lastMatch?.at
  // Acabou uma partida com o Histórico aberto em outra parte: volta para a análise dela.
  const lastAt = lastMatch?.at
  useEffect(() => {
    if (lastAt === undefined) return
    setTab('list')
    setOpened(null)
  }, [lastAt])
  const open = (m: MatchRecord) => {
    // A análise abre em Partidas, também quando o clique vem do calendário.
    setTab('list')
    setOpened(m.at)
    top.current?.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const byChampion = useMemo(() => aggregate(all, (h) => h.championKey), [all])
  const byMatchup = useMemo(() => aggregate(all.filter((h) => h.enemyKey), (h) => `${h.championKey}:${h.enemyKey}`), [all])

  return (
    <div ref={top} className="h-full overflow-y-auto px-7 py-6">
      <div className="mb-5 flex items-center gap-3">
        <div>
          <h1 className="text-xl font-semibold">Histórico</h1>
          <p className="text-[12.5px] text-muted">Clique em uma partida para ver a análise.</p>
        </div>
        {all.length > 0 && (
          <div className="ml-6 flex gap-1.5">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={tab === t.id}
                onClick={() => {
                  setTab(t.id)
                  top.current?.scrollTo({ top: 0 })
                }}
                className={`whitespace-nowrap rounded-lg border px-3.5 py-2 text-[13px] font-medium ${tab === t.id ? 'border-gold/60 bg-gold/10 text-gold' : 'border-border text-muted hover:text-text'}`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}
        {all.length > 0 && (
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

      {tab === 'list' && <WeeklyGoalCard matches={all} />}

      {tab === 'list' && shown && <PostGame key={shown.at} rec={shown} last={isLast} history={all} csTarget={csTarget} onNote={() => setScreen('notes')} />}

      {all.length === 0 ? (
        <div className="grid place-items-center rounded-xl border border-dashed border-border py-16 text-center text-[13px] text-muted">
          <History className="mb-3 text-gold" size={24} strokeWidth={1.5} />
          Nenhuma partida ainda. Abra o cliente do LoL para ler as antigas; as novas entram sozinhas com o app aberto.
        </div>
      ) : (
        <>
          {tab === 'pdl' && (
            <>
              <AccountBar accounts={accounts} mainId={mainId} viewId={viewId} games={(id) => matchesOf(all, id, mainId).length} onView={setPicked} />
              <div className="grid grid-cols-2 items-start gap-4">
                <MatchCalendar key={viewId ?? ''} matches={counted} onOpen={open} />
                <LpChart history={counted} />
              </div>
            </>
          )}
          {tab === 'champs' && (
            <div className="grid grid-cols-2 items-start gap-4">
              <section className="rounded-xl border border-border bg-surface/60 p-4">
                <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Seu WR por campeão</h3>
                <StatTable
                  rows={byChampion}
                  render={(key) => (
                    <button type="button" title="Abrir a página do campeão" onClick={() => openChampion(key)} className="hover:text-gold">
                      <Champ k={key} />
                    </button>
                  )}
                />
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
            </div>
          )}
          {tab === 'list' && (
            <section className="rounded-xl border border-border bg-surface/60 p-4">
              <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Últimas partidas</h3>
              <div className="flex flex-col gap-1.5">
                {all.slice(0, 40).map((h) => (
                  <MatchRow key={h.at} h={h} smurf={h.account && h.account !== mainId ? (accounts.find((a) => a.id === h.account)?.name ?? null) : null} onOpen={() => open(h)} />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}

type HistoryTab = 'list' | 'pdl' | 'champs'

const TABS: { id: HistoryTab; label: string }[] = [
  { id: 'list', label: 'Partidas' },
  { id: 'pdl', label: 'PDL e calendário' },
  { id: 'champs', label: 'Campeões e matchups' },
]

type Metric = { label: string; value: number | null; avg: number | null; better: 'up' | 'down'; fmt: (v: number) => string }

function PostGame({ rec, last, history, csTarget, onNote }: { rec: MatchRecord; last: boolean; history: MatchRecord[]; csTarget: number; onNote: () => void }) {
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
  const analysis = useMemo(() => analyzeMatch(rec, history, { enemyName, csTarget }), [rec, history, enemyName, csTarget])
  const gold = (v: number) => `${v > 0 ? '+' : ''}${Math.round(v).toLocaleString('pt-BR')}`
  const pct = (v: number) => `${Math.round(v * 100)}%`
  const visionPerMin = (h: MatchRecord) => (typeof h.vision === 'number' && h.durationSec ? h.vision / (h.durationSec / 60) : null)
  const metrics: Metric[] = [
    { label: 'CS/min', value: cpm, avg: avgOf(base.list, csPerMin), better: 'up', fmt: (v) => dec(v) },
    { label: 'KDA', value: kda, avg: avgOf(base.list, kdaOf), better: 'up', fmt: (v) => dec(v) },
    ...(sr
      ? ([
          { label: 'CS aos 10 min', value: rec.cs10 ?? null, avg: avgOf(base.list, (h) => h.cs10), better: 'up', fmt: (v: number) => String(Math.round(v)) },
          { label: 'Mortes até 10 min', value: rec.deaths10 ?? null, avg: avgOf(base.list, (h) => h.deaths10), better: 'down', fmt: (v: number) => dec(v, v % 1 ? 1 : 0) },
          { label: 'Ouro vs oponente (10 min)', value: rec.goldDiff10 ?? null, avg: avgOf(base.list, (h) => h.goldDiff10), better: 'up', fmt: gold },
          { label: 'Ouro vs oponente (fim)', value: rec.goldDiff ?? null, avg: avgOf(base.list, (h) => h.goldDiff), better: 'up', fmt: gold },
          { label: 'Participação em abates', value: rec.killShare ?? null, avg: avgOf(base.list, (h) => h.killShare), better: 'up', fmt: pct },
          { label: 'Parte do dano do time', value: rec.damageShare ?? null, avg: avgOf(base.list, (h) => h.damageShare), better: 'up', fmt: pct },
          { label: 'Visão por minuto', value: visionPerMin(rec), avg: avgOf(base.list, visionPerMin), better: 'up', fmt: (v: number) => dec(v) },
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
            <Trophy size={13} /> {last ? 'Análise da última partida' : `Análise da partida de ${new Date(rec.at).toLocaleDateString('pt-BR')}`}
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
            {typeof rec.damage === 'number' && <span className="text-muted">{rec.damage.toLocaleString('pt-BR')} de dano</span>}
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

      {analysis && <MatchAnalysisCard a={analysis} />}

      {sr && <StackInput rec={rec} championId={champs[rec.championKey]?.id ?? null} />}

      <div className="mt-4 grid grid-cols-3 gap-2">
        {metrics.map((m) => (
          <MetricBox key={m.label} m={m} csTarget={m.label === 'CS/min' ? csTarget : null} />
        ))}
      </div>
      <p className="mt-1.5 text-[11px] text-muted">
        Comparado com {base.list.length ? `${base.label} (${base.list.length} ${base.list.length === 1 ? 'partida' : 'partidas'})` : 'nada ainda: é a sua primeira partida registrada'}. Nestes cartões, o ouro conta só o valor dos itens. Dano, participação e visão chegam uns minutos depois da partida.
      </p>

      {sr && <MatchXray rec={rec} />}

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

/** Campeões de stack: você digita quantos acúmulos tinha no fim (o jogo não informa ao app). */
function StackInput({ rec, championId }: { rec: MatchRecord; championId: string | null }) {
  const def = stackDef(championId)
  const overrides = useApp((s) => s.data?.settings.stackTargets)
  const openChampion = useApp((s) => s.openChampion)
  const [value, setValue] = useState(rec.stacks != null ? String(rec.stacks) : '')
  const [saved, setSaved] = useState(false)
  if (!def) return null
  const minutes = rec.durationSec / 60
  const target = Math.round(targetAt(stackTargets(def, overrides), minutes))
  const n = value.trim() === '' ? null : Number(value)
  const save = async () => {
    if (n !== null && (!Number.isFinite(n) || n < 0)) return
    await window.companion.store.setMatchStacks(rec.at, n)
    setSaved(true)
  }
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-base/40 p-3 text-[12.5px]">
      <span className="font-medium">
        Quantos {def.unit} você terminou?
        <span className="ml-1.5 font-normal text-muted">
          meta aos {Math.round(minutes)} min: ~{target}
        </span>
      </span>
      <input
        value={value}
        inputMode="numeric"
        onChange={(e) => {
          setValue(e.target.value.replace(/[^0-9]/g, ''))
          setSaved(false)
        }}
        onKeyDown={(e) => e.key === 'Enter' && void save()}
        placeholder="ex.: 140"
        className="w-24 rounded-md border border-border bg-base/60 px-2.5 py-1.5 tabular-nums outline-none focus:border-gold/50"
      />
      <button type="button" onClick={() => void save()} className="rounded-md bg-gold px-3 py-1.5 font-semibold text-base hover:brightness-110">
        Salvar
      </button>
      {saved && n !== null && (
        <span className={n >= target ? 'text-positive' : 'text-negative'}>
          {Math.round((n / Math.max(1, target)) * 100)}% da meta.{' '}
          <button type="button" className="text-gold underline decoration-dotted" onClick={() => openChampion(rec.championKey, rec.lane)}>
            Ver a sua evolução
          </button>
        </span>
      )}
      <span className="w-full text-[11px] text-muted">Opcional. O jogo não informa os {def.unit} para o app; com o número, a página do campeão mostra o seu ritmo.</span>
    </div>
  )
}

function MetricBox({ m, csTarget }: { m: Metric; csTarget: number | null }) {
  const diff = m.value !== null && m.avg !== null ? m.value - m.avg : null
  // O que aparece igual na tela conta como igual (0,7 contra 0,7 não é "pior").
  const same = m.value !== null && m.avg !== null && m.fmt(m.value) === m.fmt(m.avg)
  const good = diff === null || same ? null : m.better === 'up' ? diff > 0 : diff < 0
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
        {same ? 'igual à média' : m.avg !== null ? `média ${m.fmt(m.avg)}` : m.value === null ? 'sem esse dado' : 'sem média ainda'}
        {csTarget !== null && ` • meta ${csTarget}`}
      </div>
    </div>
  )
}

/** Uma partida da lista: a cor diz o resultado, o retrato pequeno é o seu oponente. */
function MatchRow({ h, smurf, onOpen }: { h: MatchRecord; smurf: string | null; onOpen: () => void }) {
  const champs = useApp((s) => s.championsByKey)
  const sd = useApp((s) => s.staticData)
  const me = champs[h.championKey]
  const enemy = h.enemyKey ? champs[h.enemyKey] : undefined
  const tone =
    h.win === null
      ? 'border-l-border bg-surface/50 hover:bg-surface-2/60'
      : h.win
        ? 'border-l-positive bg-positive/[0.08] hover:bg-positive/[0.14]'
        : 'border-l-negative bg-negative/[0.08] hover:bg-negative/[0.14]'
  const ring = h.win === null ? 'border-border' : h.win ? 'border-positive' : 'border-negative'
  const result = h.win === null ? 'Sem resultado' : h.win ? 'Vitória' : 'Derrota'
  const title = [
    `${result}: ${me?.name ?? '?'}${enemy ? ` contra ${enemy.name}` : ''}${h.lane ? ` (${laneLabel[h.lane]})` : ''}`,
    h.buildLabel ? `Build: ${h.buildLabel}` : '',
    'Clique para ver a análise da partida',
  ]
  return (
    <button type="button" title={title.filter(Boolean).join('\n')} aria-label={title[0]} onClick={onOpen} className={`flex w-full items-center gap-4 rounded-lg border-l-4 px-3 py-2 text-left ${tone}`}>
      <span className="relative mr-1 shrink-0">
        <ChampionIcon champion={me} size={42} className={`!rounded-full border-2 ${ring}`} />
        {enemy && <ChampionIcon champion={enemy} size={22} className="absolute -bottom-0.5 -right-2 !rounded-full" />}
      </span>
      <span className="w-[86px] shrink-0 text-[15px] font-semibold tabular-nums">
        {h.kills}
        <span className="text-muted">/</span>
        <span className="text-negative">{h.deaths}</span>
        <span className="text-muted">/</span>
        {h.assists}
      </span>
      <span className="flex min-w-0 flex-1 gap-1">
        {(h.items ?? []).map((id, i) => (
          <ItemIcon key={`${id}-${i}`} id={id} sd={sd} size={26} />
        ))}
      </span>
      <span className="w-[96px] shrink-0 text-right text-[11.5px] leading-snug tabular-nums text-muted">
        {dec(csPerMin(h))} CS/min
        <br />
        {Math.round(h.durationSec / 60)} min
      </span>
      <span className="w-[76px] shrink-0 text-right">
        {h.mode && h.mode !== 'SR' ? <span className="text-[11px] text-sky-300">{h.mode === 'ARAM' ? 'ARAM' : 'Arena'}</span> : <LpArrow rec={h} />}
      </span>
      <span className="w-[72px] shrink-0 text-right text-[11px] tabular-nums text-muted">{new Date(h.at).toLocaleDateString('pt-BR')}{smurf && <span className="block truncate text-[10.5px] text-gold" title={`Jogada na conta ${smurf}`}>{smurf}</span>}</span>
    </button>
  )
}

function LpArrow({ rec }: { rec: MatchRecord }) {
  if (!rec.lp) return null
  const d = rec.lp.delta
  if (d === null) return <span className="text-[11px] text-muted">PDL…</span>
  return (
    <span className={`inline-flex items-center gap-1 text-[14px] font-semibold tabular-nums ${d > 0 ? 'text-positive' : d < 0 ? 'text-negative' : 'text-muted'}`} title={`${d > 0 ? '+' : ''}${d} PDL`}>
      {d > 0 ? <ArrowUp size={14} /> : d < 0 ? <ArrowDown size={14} /> : null}
      {Math.abs(d)}
    </span>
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
