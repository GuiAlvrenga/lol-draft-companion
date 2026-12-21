import { AlertTriangle, ChevronLeft, ChevronRight, Crosshair, Hammer, Maximize2, Minimize2, Pencil, Sparkles, Star, Swords, Zap } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { ChampionSummary, OverlayState, StaticData, ThreatInfo } from '../../shared/types'
import { AbilityIcon, ItemIcon, RunesRow } from '../components/build'
import { championIcon } from '../lib/dd'
import { laneLabel, verdictLabel } from '../lib/format'

/**
 * Overlay in-game (janela transparente por cima do jogo).
 * O clique passa para o jogo, exceto sobre elementos marcados com data-interactive.
 */
export function OverlayApp() {
  const [state, setState] = useState<OverlayState | null>(null)
  const [champs, setChamps] = useState<Record<string, ChampionSummary>>({})
  const [sd, setSd] = useState<StaticData | null>(null)
  const myKey = state?.myChampionKey ?? null

  useEffect(() => {
    document.documentElement.classList.add('overlay')
    const api = window.companion
    void api.overlay.getState().then(setState)
    const off = api.overlay.onState(setState)
    void api.data.getChampions().then((list) => setChamps(Object.fromEntries(list.map((c) => [c.key, c]))))

    // Click-through: só "pega" o mouse sobre botões e campos do painel.
    let interactive = false
    const onMove = (e: MouseEvent) => {
      const over = !!(e.target as HTMLElement | null)?.closest?.('[data-interactive]')
      if (over !== interactive) {
        interactive = over
        api.overlay.setInteractive(over)
      }
    }
    window.addEventListener('mousemove', onMove)
    return () => {
      off()
      window.removeEventListener('mousemove', onMove)
    }
  }, [])

  // Dados do patch (itens, runas) e habilidades do seu campeão.
  useEffect(() => {
    void window.companion.data.getStatic().then((s) => s && setSd(s))
  }, [myKey])

  if (!state) return null
  return state.compact ? <CompactStrip state={state} champs={champs} sd={sd} /> : <FullPanel state={state} champs={champs} sd={sd} />
}

// ---------------------------------------------------------------------------

function CompactStrip({ state, champs, sd }: { state: OverlayState; champs: Record<string, ChampionSummary>; sd: StaticData | null }) {
  const me = state.myChampionKey ? champs[state.myChampionKey] : undefined
  return (
    <div className="glass flex h-full items-center gap-3 rounded-xl border border-gold/30 px-3">
      <ChampImg champ={me} version={sd?.version ?? null} size={36} />
      <div className="flex items-center gap-2">
        <span className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">Próximo item</span>
        {state.nextItem ? (
          <>
            <ItemIcon id={state.nextItem.id} sd={sd} size={30} />
            <span className={`text-[12px] tabular-nums ${state.nextItem.missing === 0 ? 'text-positive' : 'text-gold'}`}>
              {state.nextItem.missing === 0 ? 'Pode comprar' : `Falta: ${state.nextItem.missing.toLocaleString('pt-BR')}`}
            </span>
          </>
        ) : (
          <span className="text-[12px] text-muted">Build completa</span>
        )}
      </div>
      <span className="h-8 w-px bg-border" />
      <div className="flex items-center gap-2">
        <span className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">Próxima skill</span>
        {state.nextSkill && me ? <AbilityIcon champKey={me.key} skill={state.nextSkill} sd={sd} size={28} /> : <span className="text-muted">—</span>}
        {state.nextSkill && <span className="text-[13px] font-bold text-gold">{state.nextSkill}</span>}
      </div>
      <button
        type="button"
        data-interactive
        onClick={() => void window.companion.overlay.setCompact(false)}
        className="ml-auto flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[11.5px] text-muted hover:border-gold/50 hover:text-text"
        title="Abrir painel completo"
      >
        <Maximize2 size={12} />
      </button>
    </div>
  )
}

// ---------------------------------------------------------------------------

function FullPanel({ state, champs, sd }: { state: OverlayState; champs: Record<string, ChampionSummary>; sd: StaticData | null }) {
  const me = state.myChampionKey ? champs[state.myChampionKey] : undefined
  const enemy = state.enemyKey ? champs[state.enemyKey] : undefined
  const build = state.build
  const player = state.players[state.playerIndex]
  const verdictTone =
    state.verdict === 'ALLY' ? 'border-positive/40 text-positive' : state.verdict === 'ENEMY' ? 'border-negative/40 text-negative' : 'border-gold/40 text-gold'

  return (
    <div className="glass flex h-full flex-col overflow-hidden rounded-2xl border border-gold/30 text-text">
      {/* Cabeçalho */}
      <header className="flex items-center gap-4 border-b border-border px-5 py-3.5">
        <ChampImg champ={me} version={sd?.version ?? null} size={42} round />
        <div className="min-w-0">
          <div className="truncate text-[17px] font-semibold">
            {me?.name ?? 'Seu campeão'} {state.myLane && <>• {laneLabel[state.myLane]}</>} <span className="font-normal text-muted">vs</span> {enemy?.name ?? '?'}
          </div>
          {state.verdict !== 'UNKNOWN' && (
            <span className={`mt-0.5 inline-block rounded border px-1.5 text-[10.5px] ${verdictTone}`}>
              {verdictLabel(state.verdict, me?.name ?? null, enemy?.name ?? null)}
              {state.matchupWr !== null && ` (${state.matchupWr.toFixed(1)}%)`}
            </span>
          )}
        </div>

        <div className="mx-auto flex items-center gap-1 rounded-lg border border-gold/50 bg-gold/[0.06] px-1.5 py-1">
          <IconBtn title="Player anterior" onClick={() => void window.companion.overlay.cyclePlayer(-1)} disabled={state.players.length < 2}>
            <ChevronLeft size={15} />
          </IconBtn>
          <span className="flex items-center gap-1.5 px-1 text-[13px]">
            <Swords size={13} className="text-gold" />
            Build: {player ? player.label : 'carregando…'}
          </span>
          <IconBtn title="Próximo player" onClick={() => void window.companion.overlay.cyclePlayer(1)} disabled={state.players.length < 2}>
            <ChevronRight size={15} />
          </IconBtn>
        </div>

        <button
          type="button"
          data-interactive
          onClick={() => void window.companion.overlay.setCompact(true)}
          className="flex items-center gap-1.5 rounded-lg border border-border bg-surface/60 px-3 py-1.5 text-[12.5px] hover:border-gold/50"
        >
          <Minimize2 size={13} /> Compacto
        </button>
        <button
          type="button"
          data-interactive
          onClick={() => void window.companion.overlay.hide()}
          className="flex items-center gap-1.5 rounded-lg border border-border bg-surface/60 px-3 py-1.5 text-[12.5px] hover:border-gold/50"
        >
          <kbd className="rounded bg-surface-2 px-1 text-[10.5px] text-muted">{shortcutLabel()}</kbd> Ocultar
        </button>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-2 divide-x divide-border">
        {/* Coluna esquerda */}
        <div className="flex min-h-0 flex-col gap-3.5 overflow-hidden px-5 py-4">
          <Section icon={<Hammer size={13} />} title="Build Core & Inicial">
            {build ? (
              <>
                <div className="mb-2 flex items-center gap-2">
                  <Chip label="Inicial">
                    {build.startItems.slice(0, 3).map((id, i) => (
                      <ItemIcon key={`${id}-${i}`} id={id} sd={sd} size={24} owned={state.owned.includes(id)} />
                    ))}
                  </Chip>
                  {build.boots && (
                    <Chip label="Botas">
                      <ItemIcon id={build.boots} sd={sd} size={24} owned={state.owned.includes(build.boots)} />
                    </Chip>
                  )}
                </div>
                <div className="flex gap-2">
                  {build.coreItems.map((id) => {
                    const owned = state.owned.includes(id)
                    const next = state.nextItem?.id === id
                    return (
                      <div
                        key={id}
                        className={`relative flex flex-1 flex-col items-center rounded-lg border p-2 ${owned || next ? 'border-gold/70 bg-gold/[0.05]' : 'border-border bg-surface/50'}`}
                      >
                        <ItemIcon id={id} sd={sd} size={36} owned={owned} />
                        {next && state.nextItem && (
                          <span className="mt-1 rounded bg-base/80 px-1 text-[10px] tabular-nums text-gold">
                            {state.nextItem.missing === 0 ? 'Pode comprar' : `Falta: ${state.nextItem.missing.toLocaleString('pt-BR')} ouro`}
                          </span>
                        )}
                      </div>
                    )
                  })}
                </div>
              </>
            ) : (
              <Muted>Carregando a build dos Monos…</Muted>
            )}
          </Section>

          {build?.runes && (
            <Section icon={<Sparkles size={13} />} title="Runas Ativas">
              <RunesRow page={build.runes} sd={sd} compact />
            </Section>
          )}

          {build && me && (
            <Section icon={<Pencil size={13} />} title={`Ordem de Skills ${build.skillPriority.length ? `• ${build.skillPriority.join(' > ')}` : ''}`}>
              <div className="flex gap-[3px]">
                {build.skillOrder.map((skill, i) => {
                  const lvl = i + 1
                  const spent = Object.values(state.abilityLevels).reduce((a, b) => a + b, 0)
                  const isNext = i === spent && lvl <= state.level
                  const done = i < spent
                  return (
                    <div
                      key={lvl}
                      title={`Nível ${lvl}: ${skill}`}
                      className={`flex flex-1 flex-col items-center rounded-[4px] border py-0.5 text-[10px] tabular-nums ${
                        isNext ? 'border-gold bg-gold/20 text-gold' : lvl === state.level ? 'border-gold/50 text-text' : done ? 'border-border text-muted' : 'border-border text-muted/60'
                      }`}
                    >
                      <span>{lvl}</span>
                      <span className={`font-bold ${isNext ? 'text-gold' : done ? 'text-text/70' : ''}`}>{skill}</span>
                    </div>
                  )
                })}
              </div>
            </Section>
          )}

          {state.powerSpike && (
            <div className="flex items-center gap-2.5 rounded-lg border border-border bg-surface/50 px-3 py-2 text-[12px]">
              <Zap size={13} className="text-gold" />
              <span className="font-semibold uppercase tracking-wider text-gold">Power Spike</span>
              <span className="h-3.5 w-px bg-border" />
              <span className="min-w-0 flex-1 leading-snug">{state.powerSpike}</span>
              {state.laneGold && <GoldBar me={state.laneGold.me} enemy={state.laneGold.enemy} />}
            </div>
          )}

          <NoteBox state={state} enemyName={enemy?.name ?? null} />
        </div>

        {/* Coluna direita */}
        <div className="flex min-h-0 flex-col gap-3.5 overflow-hidden px-5 py-4">
          <Section icon={<Crosshair size={13} />} title="Radar de Ameaças (ao vivo)">
            <div className="flex flex-col gap-2">
              {state.threats.slice(0, 3).map((t, i) => (
                <ThreatRow key={`${t.championKey}-${i}`} t={t} top={i === 0} champ={champs[t.championKey]} sd={sd} />
              ))}
              {state.threats.length === 0 && <Muted>Aguardando dados da partida…</Muted>}
            </div>
          </Section>

          <Section icon={<Star size={13} />} title="Situacionais Recomendados">
            <div className="flex flex-col gap-2">
              {state.situational.map((s) => (
                <div key={s.itemId} className="flex items-center gap-3 rounded-lg border border-border bg-surface/50 px-3 py-2">
                  <ItemIcon id={s.itemId} sd={sd} size={30} owned={false} />
                  <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{sd?.items[String(s.itemId)]?.name ?? s.itemId}</span>
                  <span className="shrink-0 rounded border border-gold/40 bg-gold/10 px-1.5 py-0.5 text-[10.5px] text-gold">{s.reason}</span>
                </div>
              ))}
              {state.situational.length === 0 && <Muted>Nada urgente agora: siga a build core.</Muted>}
            </div>
          </Section>
        </div>
      </div>
    </div>
  )
}

function ThreatRow({ t, top, champ, sd }: { t: ThreatInfo; top: boolean; champ?: ChampionSummary; sd: StaticData | null }) {
  const gold = t.goldDiff >= 0 ? `+${(t.goldDiff / 1000).toFixed(1)}k ouro` : `${(t.goldDiff / 1000).toFixed(1)}k ouro`
  return (
    <div className={`flex items-center gap-3 rounded-lg border px-3 py-2 ${top ? 'border-gold bg-gold/[0.07]' : 'border-border bg-surface/50'}`}>
      <ChampImg champ={champ} version={sd?.version ?? null} size={34} round />
      <div className="min-w-0 flex-1">
        <div className="truncate text-[13px] font-semibold">
          {t.name} {t.lane && <span className="font-normal text-muted">({laneLabel[t.lane]})</span>}
        </div>
        <div className="truncate text-[11.5px] text-muted">
          <span className="tabular-nums text-text/90">
            {t.kills}/{t.deaths}/{t.assists}
          </span>
          {Math.abs(t.goldDiff) >= 300 && <span className={t.goldDiff > 0 ? 'text-gold' : ''}> • {gold}</span>} • {t.profile}
        </div>
      </div>
      <div className="flex gap-1">
        {t.items.slice(0, 3).map((id, i) => (
          <ItemIcon key={`${id}-${i}`} id={id} sd={sd} size={24} />
        ))}
      </div>
    </div>
  )
}

function NoteBox({ state, enemyName }: { state: OverlayState; enemyName: string | null }) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(state.note)
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    if (!editing) setText(state.note)
  }, [state.note, editing])

  const start = () => {
    setEditing(true)
    window.companion.overlay.setEditing(true)
    setTimeout(() => ref.current?.focus(), 50)
  }
  const finish = async () => {
    setEditing(false)
    window.companion.overlay.setEditing(false)
    if (text !== state.note) await window.companion.overlay.saveNote(text)
  }

  return (
    <div className="mt-auto">
      <div className="mb-1.5 flex items-center justify-between">
        <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-gold">
          <AlertTriangle size={13} /> Nota da Matchup
        </span>
        {state.enemyKey && (
          <button
            type="button"
            data-interactive
            onClick={() => (editing ? void finish() : start())}
            className="flex items-center gap-1 text-[12px] text-gold hover:brightness-125"
          >
            <Pencil size={12} /> {editing ? 'Salvar' : 'Editar'}
          </button>
        )}
      </div>
      {editing ? (
        <textarea
          ref={ref}
          data-interactive
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              void finish()
            }
            if (e.key === 'Escape') {
              setText(state.note)
              setEditing(false)
              window.companion.overlay.setEditing(false)
            }
          }}
          rows={2}
          className="w-full resize-none rounded-lg border border-gold/50 bg-base/70 px-3 py-2 text-[12.5px] outline-none"
          placeholder={`Dica para a matchup vs ${enemyName ?? '?'}`}
        />
      ) : (
        <div className="rounded-lg border-l-2 border-gold bg-surface/60 px-3 py-2 text-[12.5px]">
          {state.note || <span className="text-muted">{state.enemyKey ? 'Sem nota para esta matchup.' : 'Oponente de rota não identificado.'}</span>}
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------

function GoldBar({ me, enemy }: { me: number; enemy: number }) {
  const total = Math.max(1, me + enemy)
  const mine = Math.round((me / total) * 100)
  return (
    <span className="flex w-[70px] shrink-0 overflow-hidden rounded-full bg-negative/60" title={`Ouro estimado: você ${me} vs ${enemy}`}>
      <span className="h-1.5 bg-gold" style={{ width: `${mine}%` }} />
    </span>
  )
}

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-gold">
        {icon}
        {title}
      </h3>
      {children}
    </section>
  )
}

function Chip({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-1 items-center gap-2 rounded-lg border border-border bg-surface/50 px-2.5 py-1.5">
      <span className="text-[12.5px]">{label}</span>
      <div className="ml-auto flex gap-1">{children}</div>
    </div>
  )
}

function IconBtn({ children, onClick, title, disabled }: { children: React.ReactNode; onClick: () => void; title: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      data-interactive
      title={title}
      disabled={disabled}
      onClick={onClick}
      className="flex h-6 w-6 items-center justify-center rounded text-gold hover:bg-gold/15 disabled:opacity-30"
    >
      {children}
    </button>
  )
}

function ChampImg({ champ, version, size, round }: { champ?: ChampionSummary; version: string | null; size: number; round?: boolean }) {
  const cls = round ? 'rounded-full' : 'rounded-md'
  if (!champ || !version) return <div style={{ width: size, height: size }} className={`${cls} shrink-0 bg-surface-2`} />
  return (
    <img
      src={championIcon(version, champ.image)}
      alt={champ.name}
      draggable={false}
      style={{ width: size, height: size }}
      className={`${cls} shrink-0 border border-gold/40 object-cover`}
    />
  )
}

function Muted({ children }: { children: React.ReactNode }) {
  return <p className="text-[12px] text-muted">{children}</p>
}

let cachedShortcut = 'Ctrl+X'
void window.companion?.store
  .get()
  .then((d) => (cachedShortcut = d.settings.overlayShortcut))
  .catch(() => undefined)
function shortcutLabel(): string {
  return cachedShortcut
}
