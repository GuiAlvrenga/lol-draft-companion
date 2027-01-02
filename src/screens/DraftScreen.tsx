import { ArrowLeftRight, Ban, Dices, FlaskConical, Hourglass, Loader2, Lock, NotebookPen, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { CompXray, DraftSlot, DraftState, MatchupInfo } from '../../shared/types'
import { BotLaneCard } from '../components/BotLaneCard'
import { BuildDesk, type DeskTab } from '../components/BuildDesk'
import { BuildPanel } from '../components/BuildPanel'
import { LanePlanCard } from '../components/LanePlanCard'
import { OpponentRecord } from '../components/OpponentRecord'
import { PickBoard } from '../components/PickBoard'
import { Badge, ChampionIcon } from '../components/ui'
import { dec, laneLabel, laneLong, pct, verdictLabel, verdictTone } from '../lib/format'
import { useApp } from '../store/appStore'

export function DraftScreen() {
  const draft = useApp((s) => s.draft)
  if (!draft) return <EmptyDraft />
  if (draft.mode && draft.mode !== 'SR') return <SimpleModeDraft draft={draft} />
  const locked = draft.allies.some((s) => s.isMe && s.championKey && !s.hover)
  return (
    <div className="flex h-full flex-col gap-4 overflow-hidden p-5">
      <TeamBar draft={draft} />
      {locked ? (
        <LockedDraft draft={draft} />
      ) : (
        <div className="flex min-h-0 flex-1 gap-4">
          <Recommendations draft={draft} />
          <MatchupDetails draft={draft} />
        </div>
      )}
    </div>
  )
}

/** Plano da lane do campeão em foco contra o oponente (quando os dois estão definidos). */
function LanePlanFor({ allyKey, enemyKey, slim }: { allyKey: string | null; enemyKey: string | null; slim?: boolean }) {
  const builds = useApp((s) => s.builds)
  const plan = builds?.lanePlan
  if (!plan || !allyKey || !enemyKey || builds.championKey !== allyKey || plan.enemyKey !== enemyKey) return null
  return <LanePlanCard plan={plan} myKey={allyKey} slim={slim} />
}

/** ARAM e Arena: sem rotas nem recomendações; só os times, a build e o Raio-X. */
function SimpleModeDraft({ draft }: { draft: DraftState }) {
  const champs = useApp((s) => s.championsByKey)
  const me = draft.myChampionKey ? champs[draft.myChampionKey] : undefined
  const label = draft.mode === 'ARAM' ? 'ARAM' : 'Arena'
  return (
    <div className="flex h-full flex-col gap-4 overflow-hidden p-5">
      <TeamBar draft={draft} />
      <section className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pr-1">
        <header className="flex flex-wrap items-center gap-3 border-b border-border pb-3">
          <h2 className="text-[19px] font-semibold">
            {me?.name ?? 'Seu campeão'}
            <span className="ml-2 text-[14px] font-normal text-muted">• {label}</span>
          </h2>
          <Badge tone="gold">Builds de {label} (Lolalytics)</Badge>
        </header>
        {draft.myChampionKey ? (
          <BuildPanel enemyName={null} />
        ) : (
          <p className="text-[13px] text-muted">A build aparece quando você tiver um campeão.</p>
        )}
        <XrayCard ally={draft.xray.ally} enemy={draft.xray.enemy} />
      </section>
    </div>
  )
}

// ---------------------------------------------------------------------------

function EmptyDraft() {
  const connected = useApp((s) => s.lcu?.connected)
  const [loading, setLoading] = useState(false)
  return (
    <div className="grid h-full place-items-center p-8">
      <div className="max-w-md rounded-xl border border-border bg-surface p-8 text-center">
        <Hourglass className="mx-auto mb-4 text-gold" size={28} strokeWidth={1.5} />
        <h2 className="mb-2 text-lg font-semibold">Aguardando Seleção de Campeões</h2>
        <p className="mb-6 text-sm leading-relaxed text-muted">
          {connected
            ? 'Quando a seleção começar, esta tela abre sozinha com o 5v5 ao vivo e as recomendações da sua pool.'
            : 'Abra o cliente do LoL. Quando a seleção começar, esta tela abre sozinha.'}
        </p>
        <button
          disabled={loading}
          onClick={async () => {
            setLoading(true)
            await window.companion.draft.startDemo().finally(() => setLoading(false))
          }}
          className="inline-flex items-center gap-2 rounded-lg border border-gold/50 px-4 py-2 text-[13px] font-semibold text-gold hover:bg-gold/10 disabled:opacity-50"
        >
          {loading ? <Loader2 size={15} className="animate-spin" /> : <FlaskConical size={15} />}
          Simular um Draft
        </button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Barra 5v5

function useCountdown(endsAt: number | null): number | null {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!endsAt) return
    const t = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(t)
  }, [endsAt])
  return endsAt ? Math.max(0, Math.ceil((endsAt - now) / 1000)) : null
}

function TeamBar({ draft }: { draft: DraftState }) {
  const seconds = useCountdown(draft.timerEndsAt)
  const matchupByLane = new Map(draft.matchups.map((m) => [m.lane, m]))

  return (
    <section className="relative shrink-0 rounded-xl border border-gold/25 bg-surface/70">
      {draft.demo && <DemoBanner />}
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-stretch">
        {/* Seu time */}
        <div className="px-4 pb-3 pt-2.5">
          <div className="mb-2 flex items-center gap-3">
            <BanRow bans={draft.allyBans} />
            <span className="h-px flex-1 bg-border" />
            <span className="text-[12px] font-semibold tracking-[0.16em] text-gold">SEU TIME</span>
            <span className="h-px flex-1 bg-border" />
          </div>
          <div className="flex justify-between gap-1">
            {draft.allies.map((s) => (
              <Slot key={s.cellId} slot={s} side="ally" matchup={s.lane ? matchupByLane.get(s.lane) : undefined} />
            ))}
          </div>
        </div>

        {/* Centro: fase e timer */}
        <div className="flex flex-col items-center justify-center gap-1.5 border-x border-border px-4">
          <div className="grid h-11 w-11 rotate-45 place-items-center rounded-md border border-gold/60 bg-base">
            <span className="-rotate-45 text-[13px] font-bold text-gold">VS</span>
          </div>
          <span className="mt-1 text-[11px] text-muted">{draft.phaseLabel}</span>
          {seconds !== null && <span className="text-[15px] font-semibold tabular-nums">{seconds}s</span>}
        </div>

        {/* Inimigo */}
        <div className="px-4 pb-3 pt-2.5">
          <div className="mb-2 flex items-center gap-3">
            <span className="h-px flex-1 bg-border" />
            <span className="text-[12px] font-semibold tracking-[0.16em] text-negative/90">INIMIGO</span>
            <span className="h-px flex-1 bg-border" />
            <BanRow bans={draft.enemyBans} />
          </div>
          <div className="flex justify-between gap-1">
            {draft.enemies.map((s) => (
              <Slot key={s.cellId} slot={s} side="enemy" draft={draft} />
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

function DemoBanner() {
  return (
    <div className="absolute -top-2.5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-full border border-gold/40 bg-base px-2 py-0.5 text-[11px] text-gold">
      <FlaskConical size={12} />
      Simulação
      <button onClick={() => void window.companion.draft.startDemo()} className="ml-1 flex items-center gap-1 rounded px-1 text-muted hover:text-text" title="Nova simulação">
        <Dices size={12} /> Nova
      </button>
      <button onClick={() => void window.companion.draft.stopDemo()} className="flex items-center rounded px-1 text-muted hover:text-text" title="Sair da simulação">
        <X size={12} />
      </button>
    </div>
  )
}

function BanRow({ bans }: { bans: string[] }) {
  const champs = useApp((s) => s.championsByKey)
  const slots = Array.from({ length: 5 }, (_, i) => bans[i] ?? null)
  return (
    <div className="flex items-center gap-1">
      <span className="mr-1 text-[10px] font-semibold tracking-wider text-muted">BANS</span>
      {slots.map((key, i) =>
        key ? (
          <div key={i} className="relative" title={champs[key]?.name}>
            <ChampionIcon champion={champs[key]} size={20} className="grayscale" />
            <span className="absolute inset-0 rounded-md ring-1 ring-negative/70" />
          </div>
        ) : (
          <span key={i} className="grid h-5 w-5 place-items-center rounded-md border border-negative/30 text-negative/50">
            <Ban size={11} />
          </span>
        ),
      )}
    </div>
  )
}

function Slot({ slot, side, matchup, draft }: { slot: DraftSlot; side: 'ally' | 'enemy'; matchup?: MatchupInfo; draft?: DraftState }) {
  const champ = useApp((s) => (slot.championKey ? s.championsByKey[slot.championKey] : undefined))
  const [flexOpen, setFlexOpen] = useState(false)
  const highlight = slot.isMe ? 'border-gold bg-gold/10' : slot.isLaneOpponent ? 'border-negative/60 bg-negative/5' : 'border-transparent'

  return (
    <div className="relative flex w-[92px] min-w-0 flex-col items-center">
      <div className={`relative flex w-full flex-col items-center rounded-lg border px-1 pb-1.5 pt-2 ${highlight}`}>
        {slot.isMe && <span className="absolute -top-2 rounded bg-gold px-1.5 text-[9.5px] font-bold text-base">VOCÊ</span>}
        <div className="relative">
          {champ ? (
            <ChampionIcon champion={champ} size={48} className={slot.hover ? 'opacity-50' : ''} />
          ) : (
            <div className="grid h-12 w-12 place-items-center rounded-md border border-dashed border-border text-muted/50">?</div>
          )}
          {slot.hover && champ && <span className="absolute inset-x-0 bottom-0.5 text-center text-[9px] font-semibold text-gold">HOVER</span>}
          {!slot.hover && champ && side === 'ally' && slot.isMe && (
            <Lock size={11} className="absolute -right-1 -bottom-1 rounded bg-base p-0.5 text-gold" />
          )}
        </div>
        <span className="mt-1 w-full truncate text-center text-[11.5px]">
          {champ?.name ?? (side === 'ally' ? (slot.isMe ? 'Você' : 'Escolhendo…') : '—')}
        </span>
        <span className={`text-[10.5px] ${slot.laneFromOverride ? 'text-gold' : 'text-muted'}`} title={slot.laneFromClient ? 'Rota do cliente' : 'Rota inferida pelo campeão'}>
          {slot.lane ? laneLabel[slot.lane] : '—'}
          {slot.lane && !slot.laneFromClient && !slot.laneFromOverride && champ && <span className="text-muted/60">?</span>}
        </span>
      </div>

      {/* Indicador de matchup da rota (aliados) */}
      {side === 'ally' && matchup && matchup.verdict !== 'UNKNOWN' && (
        <span className="mt-1">
          <Badge tone={verdictTone[matchup.verdict]}>{pct(matchup.wr)}</Badge>
        </span>
      )}

      {/* Troca manual de laner (Flex) */}
      {side === 'enemy' && slot.isLaneOpponent && draft && (
        <button
          onClick={() => setFlexOpen((v) => !v)}
          className="mt-1 flex items-center gap-1 rounded border border-border bg-base px-1.5 py-0.5 text-[10px] text-gold hover:border-gold/50"
        >
          <ArrowLeftRight size={10} /> Trocar Laner
        </button>
      )}
      {side === 'enemy' && !draft?.enemies.some((e) => e.isLaneOpponent) && draft?.myLane && slot.championKey && (
        <button
          onClick={() => void window.companion.draft.setEnemyLane(slot.cellId, draft.myLane)}
          className="mt-1 rounded border border-border bg-base px-1.5 py-0.5 text-[10px] text-muted hover:text-gold"
          title="Marcar como seu oponente de rota"
        >
          É meu laner
        </button>
      )}
      {flexOpen && draft && <FlexMenu draft={draft} current={slot} onClose={() => setFlexOpen(false)} />}
    </div>
  )
}

function FlexMenu({ draft, current, onClose }: { draft: DraftState; current: DraftSlot; onClose: () => void }) {
  const champs = useApp((s) => s.championsByKey)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && onClose()
    window.addEventListener('mousedown', onDown)
    return () => window.removeEventListener('mousedown', onDown)
  }, [onClose])
  const others = draft.enemies.filter((e) => e.cellId !== current.cellId && e.championKey)
  return (
    <div ref={ref} className="absolute top-full z-20 mt-1 w-48 rounded-lg border border-border bg-base p-1.5 shadow-2xl">
      <div className="px-2 pb-1.5 pt-1 text-[11px] text-muted">Quem vai na sua rota ({draft.myLane ? laneLong[draft.myLane] : ''})?</div>
      {others.map((e) => (
        <button
          key={e.cellId}
          onClick={() => {
            void window.companion.draft.setEnemyLane(e.cellId, draft.myLane)
            onClose()
          }}
          className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[12.5px] hover:bg-surface"
        >
          <ChampionIcon champion={champs[e.championKey!]} size={22} />
          <span className="flex-1 truncate">{champs[e.championKey!]?.name}</span>
          <span className="text-[10.5px] text-muted">{e.lane ? laneLabel[e.lane] : ''}</span>
        </button>
      ))}
      {current.laneFromOverride && (
        <button
          onClick={() => {
            void window.companion.draft.setEnemyLane(current.cellId, null)
            onClose()
          }}
          className="mt-1 w-full rounded-md px-2 py-1.5 text-left text-[12px] text-muted hover:bg-surface hover:text-text"
        >
          Voltar para a rota automática
        </button>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Recomendações

function Recommendations({ draft }: { draft: DraftState }) {
  const [tab, setTab] = useState<'pool' | 'meta'>('pool')
  const champs = useApp((s) => s.championsByKey)
  const recs = tab === 'pool' ? draft.pool : draft.meta
  const ban = draft.bans[0]

  return (
    <aside className="flex w-[360px] shrink-0 xl:w-[392px] flex-col overflow-hidden rounded-xl border border-border bg-surface/60">
      <div className="grid grid-cols-2 border-b border-border">
        {(['pool', 'meta'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`relative py-3 text-[12.5px] font-semibold tracking-wide ${tab === t ? 'text-gold' : 'text-muted hover:text-text'}`}
          >
            {t === 'pool' ? 'SUA POOL' : 'Meta Geral'}
            {tab === t && <span className="absolute inset-x-6 bottom-0 h-0.5 rounded-full bg-gold" />}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-3">
        {draft.loadingStats && recs.length === 0 && (
          <div className="flex items-center justify-center gap-2 py-10 text-[12.5px] text-muted">
            <Loader2 size={14} className="animate-spin" /> Buscando estatísticas…
          </div>
        )}
        {!draft.loadingStats && recs.length === 0 && (
          <p className="px-4 py-10 text-center text-[12.5px] leading-relaxed text-muted">
            {tab === 'pool'
              ? draft.myLane
                ? `Nenhum campeão da sua pool para ${laneLong[draft.myLane]} disponível. Veja a aba Meta Geral ou adicione campeões no Hub.`
                : 'Sua rota ainda não foi definida.'
              : 'Sem dados do meta para esta rota agora.'}
          </p>
        )}
        {recs.length > 0 && <PickBoard key={tab} recs={recs} draft={draft} />}
        {draft.statsError && <p className="px-1 text-[11px] leading-snug text-negative/80">{draft.statsError}</p>}
      </div>

      {ban && (
        <div className="flex items-center gap-3 border-t border-border bg-base/40 px-3 py-2.5">
          <ChampionIcon champion={champs[ban.championKey]} size={36} />
          <div className="min-w-0 flex-1">
            <div className="text-[12.5px]">
              Ban Sugerido: <span className="font-semibold">{champs[ban.championKey]?.name}</span>
            </div>
            <span className="mt-0.5 inline-flex items-center gap-1 rounded border border-negative/30 bg-negative/10 px-1.5 text-[10.5px] text-negative">
              <Ban size={10} /> {ban.reason}
            </span>
          </div>
          {ban.personal && ban.personal.wins + ban.personal.losses > 0 && (
            <div className="shrink-0 text-right leading-tight" title="Os seus resultados contra ele">
              <div className="text-[12.5px] font-semibold tabular-nums">
                {ban.personal.wins}V <span className="text-negative">{ban.personal.losses}D</span>
              </div>
              <div className="text-[10px] text-muted">você contra</div>
            </div>
          )}
          <div className="flex gap-1">
            {draft.bans.slice(1).map((b) => (
              <span
                key={b.championKey}
                title={`${champs[b.championKey]?.name}: ${b.reason}${b.personal ? ` • você contra: ${b.personal.wins}V ${b.personal.losses}D` : ''}`}
              >
                <ChampionIcon champion={champs[b.championKey]} size={24} className="opacity-70" />
              </span>
            ))}
          </div>
        </div>
      )}
    </aside>
  )
}

// ---------------------------------------------------------------------------
// Detalhes da matchup

function MatchupHeader({ draft, children }: { draft: DraftState; children?: React.ReactNode }) {
  const champs = useApp((s) => s.championsByKey)
  const focus = draft.focus
  const ally = focus?.allyKey ? champs[focus.allyKey] : undefined
  const enemy = focus?.enemyKey ? champs[focus.enemyKey] : undefined
  return (
    <header className="flex flex-wrap items-center gap-3 border-b border-border pb-3">
      <h2 className="text-[19px] font-semibold">
        {ally?.name ?? 'Seu campeão'} <span className="text-muted">vs</span> {enemy?.name ?? '?'}
        <span className="ml-2 text-[14px] font-normal text-muted">• {draft.myLane ? `${laneLong[draft.myLane]} Matchup` : 'Rota indefinida'}</span>
      </h2>
      {focus && (
        <Badge tone={verdictTone[focus.verdict]}>
          {verdictLabel(focus.verdict, ally?.name ?? null, enemy?.name ?? null)}
          {focus.wr !== null && ` (${dec(focus.wr)}%)`}
        </Badge>
      )}
      {focus && focus.games > 0 && <span className="text-[11.5px] text-muted">{focus.games.toLocaleString('pt-BR')} jogos</span>}
      {draft.loadingStats && <Loader2 size={14} className="animate-spin text-muted" />}
      {children}
    </header>
  )
}

/** Depois de travar: a lista de builds, a build aberta inteira e, ao lado, a sua nota e a sua rota. */
function LockedDraft({ draft }: { draft: DraftState }) {
  const [pool, setPool] = useState(false)
  const [tab, setTab] = useState<DeskTab>('build')
  const champs = useApp((s) => s.championsByKey)
  const enemyKey = draft.focus?.enemyKey ?? null
  return (
    <div className="flex min-h-0 flex-1 gap-4">
      <BuildDesk
        enemyName={enemyKey ? (champs[enemyKey]?.name ?? null) : null}
        pool={pool}
        onPool={() => setPool(!pool)}
        tab={tab}
        onTab={setTab}
        note={
          <>
            {draft.opponentRecord && <OpponentRecord record={draft.opponentRecord} note={null} />}
            <NoteCard allyKey={draft.focus?.allyKey ?? null} enemyKey={enemyKey} />
          </>
        }
        teams={
          <>
            <TeamMatchups matchups={draft.matchups} />
            <XrayCard ally={draft.xray.ally} enemy={draft.xray.enemy} />
          </>
        }
      >
        {/* Com a pool aberta não sobra largura para a coluna da direita: ela desce para cá. */}
        {pool && <LaneAside draft={draft} onNote={() => setTab('note')} />}
      </BuildDesk>
      {pool ? (
        <Recommendations draft={draft} />
      ) : (
        <aside className="flex w-[330px] shrink-0 flex-col gap-2 overflow-y-auto pr-1 xl:w-[430px]">
          <LaneAside draft={draft} onNote={() => setTab('note')} />
        </aside>
      )}
    </div>
  )
}

/** A sua rota: plano da lane com os spikes, o 2v2 e, em uma linha, você contra ele. */
function LaneAside({ draft, onNote }: { draft: DraftState; onNote: () => void }) {
  const allyKey = draft.focus?.allyKey ?? null
  const enemyKey = draft.focus?.enemyKey ?? null
  return (
    <>
      <LanePlanFor allyKey={allyKey} enemyKey={enemyKey} slim />
      {draft.botLane && <BotLaneCard bot={draft.botLane} slim />}
      {allyKey && enemyKey && <YouVsCard draft={draft} noteKey={`${allyKey}:${enemyKey}`} enemyKey={enemyKey} onNote={onNote} />}
    </>
  )
}

function YouVsCard({ draft, noteKey, enemyKey, onNote }: { draft: DraftState; noteKey: string; enemyKey: string; onNote: () => void }) {
  const enemy = useApp((s) => s.championsByKey[enemyKey]?.name ?? 'ele')
  const note = useApp((s) => s.data?.matchupNotes[noteKey])
  const r = draft.opponentRecord?.enemyKey === enemyKey && draft.opponentRecord.games > 0 ? draft.opponentRecord : null
  return (
    <button type="button" onClick={onNote} className={`rounded-xl border px-3 py-1.5 text-left text-[12.5px] leading-snug hover:border-gold/50 ${note ? 'border-gold/50 bg-gold/[0.05]' : 'border-border bg-surface/60'}`}>
      <span className="flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate font-semibold">{r ? `Você ganhou ${r.wins} de ${r.games} contra ${enemy}` : `Você ainda não jogou contra ${enemy}`}</span>
        <span className="flex shrink-0 items-center gap-1 text-gold"><NotebookPen size={12} /> {note ? 'ver nota' : 'anotar'}</span>
      </span>
      <span className="block truncate text-[12px] text-muted">{note ? `Sua nota: ${note}` : r?.winBuild ? `Última vitória com: ${r.winBuild}` : 'Sem nota dessa matchup.'}</span>
    </button>
  )
}

function MatchupDetails({ draft }: { draft: DraftState }) {
  const champs = useApp((s) => s.championsByKey)
  const focus = draft.focus
  const ally = focus?.allyKey ? champs[focus.allyKey] : undefined
  const enemy = focus?.enemyKey ? champs[focus.enemyKey] : undefined

  return (
    <section className="flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto pr-1">
      <MatchupHeader draft={draft} />

      {draft.opponentRecord && <OpponentRecord record={draft.opponentRecord} note={ally ? `${ally.key}:${draft.opponentRecord.enemyKey}` : null} />}

      {draft.botLane && <BotLaneCard bot={draft.botLane} />}

      <BuildPanel enemyName={enemy?.name ?? null} />

      <LanePlanFor allyKey={focus?.allyKey ?? null} enemyKey={focus?.enemyKey ?? null} />

      <TeamMatchups matchups={draft.matchups} />

      <div className="grid grid-cols-2 gap-4">
        <XrayCard ally={draft.xray.ally} enemy={draft.xray.enemy} />
        <NoteCard allyKey={focus?.allyKey ?? null} enemyKey={focus?.enemyKey ?? null} />
      </div>
    </section>
  )
}

function TeamMatchups({ matchups }: { matchups: MatchupInfo[] }) {
  const champs = useApp((s) => s.championsByKey)
  return (
    <div className="rounded-xl border border-border bg-surface/60 p-4">
      <div className="mb-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Matchups do Time</div>
      <div className="grid grid-cols-5 gap-2">
        {matchups.map((m) => {
          const a = m.allyKey ? champs[m.allyKey] : undefined
          const e = m.enemyKey ? champs[m.enemyKey] : undefined
          const color =
            m.verdict === 'ALLY' ? 'border-positive/40' : m.verdict === 'ENEMY' ? 'border-negative/40' : m.verdict === 'SKILL' ? 'border-gold/40' : 'border-border'
          return (
            <div key={m.lane} className={`rounded-lg border bg-base/40 p-2 ${color}`}>
              <div className="mb-1.5 text-[10.5px] font-semibold text-muted">{laneLong[m.lane]}</div>
              <div className="flex items-center gap-1">
                <ChampionIcon champion={a} size={26} />
                <span className="text-[10px] text-muted">vs</span>
                <ChampionIcon champion={e} size={26} />
              </div>
              <div className="mt-1.5 text-[10.5px] leading-tight">
                {m.verdict === 'UNKNOWN' ? (
                  <span className="text-muted">{a && e ? 'Sem dados' : 'Aguardando'}</span>
                ) : (
                  <span className={m.verdict === 'ALLY' ? 'text-positive' : m.verdict === 'ENEMY' ? 'text-negative' : 'text-gold'}>
                    {m.verdict === 'ALLY' ? 'Favorável' : m.verdict === 'ENEMY' ? 'Desfavorável' : 'Skill Matchup'}{' '}
                    <span className="tabular-nums">{pct(m.wr)}</span>
                  </span>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function level(v: number, words: [string, string, string]): string {
  return v >= 70 ? words[0] : v >= 45 ? words[1] : words[2]
}

function XrayCard({ ally, enemy }: { ally: CompXray; enemy: CompXray }) {
  return (
    <div className="rounded-xl border border-border bg-surface/60 p-4">
      <div className="mb-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Raio-X da Comp</div>
      {ally.champions === 0 ? (
        <p className="text-[12.5px] text-muted">Aparece quando o seu time começar a escolher.</p>
      ) : (
        <>
          <div className="mb-1 text-[12px]">
            Dano: <span className="text-gold-soft">AD {ally.ad}%</span> <span className="text-muted">/</span>{' '}
            <span className="text-sky-400">AP {ally.ap}%</span>
          </div>
          <div className="mb-4 flex h-1.5 overflow-hidden rounded-full bg-surface-2">
            <div className="bg-gold-soft" style={{ width: `${ally.ad}%` }} />
            <div className="bg-sky-500" style={{ width: `${ally.ap}%` }} />
          </div>
          <Bar label="Controle de Grupo (CC)" value={ally.cc} word={level(ally.cc, ['Alto', 'Médio', 'Baixo'])} />
          <Bar label="Linha de Frente" value={ally.frontline} word={level(ally.frontline, ['Alta', 'Média', 'Baixa'])} />
          <Bar label="Late Game" value={ally.lateGame} word={level(ally.lateGame, ['Forte', 'Médio', 'Fraco'])} />
          {ally.alerts.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1">
              {ally.alerts.map((a) => (
                <Badge key={a} tone="negative">
                  Seu time: {a.toLowerCase()}
                </Badge>
              ))}
            </div>
          )}
          <div className="mt-3 text-[12px] text-muted">
            Sua comp: <span className="text-gold">{ally.style}</span>
            {enemy.champions > 0 && (
              <>
                {' '}
                • Inimigo: <span className="text-gold">{enemy.style}</span>{' '}
                <span className="tabular-nums">
                  (AD {enemy.ad}% / AP {enemy.ap}%)
                </span>
              </>
            )}
          </div>
        </>
      )}
    </div>
  )
}

function Bar({ label, value, word }: { label: string; value: number; word: string }) {
  return (
    <div className="mb-2 grid grid-cols-[1fr_auto_110px_36px] items-center gap-2 text-[12px]">
      <span className="text-muted">{label}</span>
      <span className="text-gold">{word}</span>
      <div className="h-1.5 overflow-hidden rounded-full bg-surface-2">
        <div className="h-full rounded-full bg-gold" style={{ width: `${value}%` }} />
      </div>
      <span className="text-right tabular-nums text-muted">{value}%</span>
    </div>
  )
}

function NoteCard({ allyKey, enemyKey }: { allyKey: string | null; enemyKey: string | null }) {
  const champs = useApp((s) => s.championsByKey)
  const notes = useApp((s) => s.data?.matchupNotes ?? {})
  const setNote = useApp((s) => s.setNote)
  const key = allyKey && enemyKey ? `${allyKey}:${enemyKey}` : null
  const saved = key ? (notes[key] ?? '') : ''
  const [text, setText] = useState(saved)
  useEffect(() => setText(saved), [saved, key])

  return (
    <div className={`flex flex-col rounded-xl border p-4 ${saved ? 'border-gold/50 bg-gold/[0.05]' : 'border-border bg-surface/60'}`}>
      <div className={`mb-3 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] ${saved ? 'text-gold' : 'text-muted'}`}>
        <NotebookPen size={13} /> {saved ? 'Sua nota dessa matchup' : 'Nota da Matchup'}
        {saved && <span className="ml-auto font-normal normal-case tracking-normal text-muted">você anotou antes</span>}
      </div>
      {!key ? (
        <p className="text-[12.5px] text-muted">Disponível quando o seu campeão e o oponente de rota estiverem definidos.</p>
      ) : (
        <>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onBlur={() => text !== saved && void setNote(key, text)}
            placeholder={`Dicas para ${champs[allyKey!]?.name} vs ${champs[enemyKey!]?.name}…`}
            className="min-h-[110px] flex-1 resize-none rounded-md border border-border bg-base/50 p-2.5 text-[12.5px] leading-relaxed outline-none focus:border-gold/50"
          />
          <span className="mt-1.5 text-[11px] text-muted">Salva ao sair do campo. Também aparece (e dá para editar) no overlay da partida.</span>
        </>
      )}
    </div>
  )
}
