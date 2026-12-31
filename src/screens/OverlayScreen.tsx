import {
  AlertTriangle,
  Bell,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Coins,
  Crosshair,
  Flag,
  GripVertical,
  Hammer,
  Maximize2,
  Minimize2,
  Pencil,
  Shield,
  ShoppingCart,
  Sparkles,
  Star,
  Swords,
  Target,
  Timer,
  Users,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { BuildSwap, ChampionSummary, DuoSide, LaneSide, ObjectiveCount, OverlayBlockId, OverlayBlocks, OverlayState, Settings, ShoppingList, StaticData, StoreData, ThreatInfo } from '../../shared/types'
import { DEFAULT_SETTINGS } from '../../shared/types'
import { AbilityIcon, ItemIcon, RunesRow } from '../components/build'
import { LanePlanCard } from '../components/LanePlanCard'
import { DragonIcon, LolIcon, type LolIconId } from '../components/lolIcons'
import { championIcon } from '../lib/dd'
import { clock, dec, laneLabel, verdictLabel } from '../lib/format'
import { counterTips } from '../../shared/counterTips'
import { skillProgress } from '../../shared/skills'
import { formatMinute } from '../../shared/stackTargets'
import type { OverlayChampGuide } from '../../shared/types'

/**
 * Overlay in-game (janela transparente por cima do jogo).
 * O clique passa para o jogo, exceto sobre elementos marcados com data-interactive.
 */

/** Antes dos 14 min o foco é a lane; depois, itens e ameaças. */
const EARLY_HIDDEN: OverlayBlockId[] = ['teamGold', 'resists']
const LATE_HIDDEN: OverlayBlockId[] = ['skills', 'spike', 'lane', 'lanePlan']
const PHASE_SPLIT_SEC = 14 * 60
/** As runas não mudam na partida: depois disso dão lugar ao resto. */
const RUNES_UNTIL_SEC = 90

function effectiveBlocks(settings: Settings, store: StoreData | null, state: OverlayState): OverlayBlocks {
  const profile = state.myChampionKey ? store?.overlayProfiles[state.myChampionKey] : undefined
  const base = { ...(profile?.blocks ?? settings.overlayBlocks) }
  if (settings.overlayPhaseLayout) {
    const hide = state.gameTime < PHASE_SPLIT_SEC ? EARLY_HIDDEN : LATE_HIDDEN
    for (const b of hide) base[b] = false
  }
  // Tela de carregamento: ainda não há números da partida, só a comp.
  if (state.loading) for (const b of ['lane', 'cs', 'teamGold', 'resists', 'objectives', 'spike', 'timers'] as const) base[b] = false
  // ARAM e Arena: sem rota, sem meta de CS e sem dragão/barão.
  if (state.mode && state.mode !== 'SR') for (const b of ['lane', 'cs', 'objectives', 'timers', 'lanePlan', 'note'] as const) base[b] = false
  return base
}

export function OverlayApp() {
  const [state, setState] = useState<OverlayState | null>(null)
  const [store, setStore] = useState<StoreData | null>(null)
  const [champs, setChamps] = useState<Record<string, ChampionSummary>>({})
  const [sd, setSd] = useState<StaticData | null>(null)
  const myKey = state?.myChampionKey ?? null

  useEffect(() => {
    document.documentElement.classList.add('overlay')
    const api = window.companion
    void api.overlay.getState().then(setState)
    const offState = api.overlay.onState(setState)
    void api.store.get().then(setStore)
    const offStore = api.store.onChange(setStore)
    void api.data.getChampions().then((list) => setChamps(Object.fromEntries(list.map((c) => [c.key, c]))))

    // Click-through: só "pega" o mouse sobre botões e campos do painel.
    let interactive = false
    // Botão apertado (ex.: arrastando a barra de rolagem): não solta o mouse no meio.
    let pressed = false
    const onDown = () => (pressed = true)
    const onMove = (e: MouseEvent) => {
      pressed = e.buttons !== 0
      const over = pressed ? interactive : !!(e.target as HTMLElement | null)?.closest?.('[data-interactive]')
      if (over !== interactive) {
        interactive = over
        api.overlay.setInteractive(over)
      }
    }
    // Saiu da janela: devolve o clique para o jogo.
    const onLeave = () => {
      pressed = false
      if (interactive) {
        interactive = false
        api.overlay.setInteractive(false)
      }
    }
    // O main também informa o cursor: cobre o painel que abriu ou mudou com o mouse parado em cima.
    const offCursor = api.overlay.onCursor((c) => {
      if (!c.inside) pressed = false
      if (pressed) return
      const over = c.inside && !!document.elementFromPoint(c.x, c.y)?.closest('[data-interactive]')
      interactive = over
      if (over !== c.catching) api.overlay.setInteractive(over)
    })
    window.addEventListener('mousedown', onDown)
    window.addEventListener('mousemove', onMove)
    document.documentElement.addEventListener('mouseleave', onLeave)
    return () => {
      offState()
      offStore()
      offCursor()
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('mousemove', onMove)
      document.documentElement.removeEventListener('mouseleave', onLeave)
    }
  }, [])

  // Dados do patch (itens, runas) e habilidades do seu campeão e dos inimigos.
  const enemyKeys = (state?.threats ?? []).map((t) => t.championKey).sort().join(',')
  useEffect(() => {
    void window.companion.data.getStatic().then((s) => s && setSd(s))
  }, [myKey, enemyKeys])

  const settings = store?.settings ?? DEFAULT_SETTINGS
  useEffect(() => {
    document.documentElement.style.setProperty('--overlay-alpha', String(settings.overlayOpacity))
    document.documentElement.classList.toggle('ghost', settings.overlayGhost)
  }, [settings.overlayOpacity, settings.overlayGhost])

  if (!state) return null
  const blocks = effectiveBlocks(settings, store, state)
  return (
    <>
      {state.compact ? (
        <CompactStrip state={state} champs={champs} sd={sd} settings={settings} blocks={blocks} />
      ) : (
        <FullPanel state={state} champs={champs} sd={sd} settings={settings} blocks={blocks} />
      )}
      <Alerts alerts={state.alerts} compact={state.compact} />
    </>
  )
}

// ---------------------------------------------------------------------------

function DragHandle({ size = 14 }: { size?: number }) {
  const [dragging, setDragging] = useState(false)
  // Ref (e não só o estado): um clique rápido solta antes do React redesenhar.
  const active = useRef(false)
  const stop = () => {
    if (!active.current) return
    active.current = false
    setDragging(false)
    window.companion.overlay.dragEnd()
  }
  return (
    <span
      data-interactive
      className={`-my-1 -ml-1 flex cursor-move touch-none select-none items-center self-stretch rounded px-1.5 ${dragging ? 'bg-gold/15 text-gold' : 'text-muted/70 hover:bg-gold/10 hover:text-gold'}`}
      title="Segure e arraste para mudar o overlay de lugar"
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
        active.current = true
        setDragging(true)
        window.companion.overlay.dragStart()
      }}
      onPointerUp={stop}
      onLostPointerCapture={stop}
    >
      <GripVertical size={size} />
    </span>
  )
}

function CompactStrip({ state, champs, sd, settings, blocks }: { state: OverlayState; champs: Record<string, ChampionSummary>; sd: StaticData | null; settings: Settings; blocks: OverlayBlocks }) {
  const me = state.myChampionKey ? champs[state.myChampionKey] : undefined
  const buy = state.buyAlert
  // Faixa: só o objetivo que nasce em até 90 s (ou que já está vivo).
  const soon = blocks.timers ? (state.upcoming ?? []).find((o) => o.spawnAt - state.gameTime <= 90) : undefined
  const start = state.build?.startItems ?? []
  // Começo da partida: os itens iniciais que ainda faltam comprar.
  const startBuy = !state.loading && state.shopping?.kind === 'start' ? state.shopping.parts.filter((p) => p.status !== 'owned') : []
  return (
    // A janela tem largura para o pior caso; a faixa ocupa só o que mostra (o resto é transparente e o clique passa para o jogo).
    <div className={`glass flex h-full w-fit max-w-full items-center gap-3 rounded-xl border px-2.5 ${buy || startBuy.some((p) => p.status !== 'wait') ? 'border-positive/70' : 'border-gold/30'}`}>
      <DragHandle />
      <ChampImg champ={me} version={sd?.version ?? null} size={36} />
      <div className="flex min-w-0 items-center gap-2">
        {state.loading ? (
          <>
            <span className="text-[11px] text-muted">Comece com</span>
            {start.length ? start.slice(0, 3).map((id, i) => <ItemIcon key={`${id}-${i}`} id={id} sd={sd} size={28} />) : <span className="text-[12px] text-muted">carregando build…</span>}
            {state.matchupWr !== null && (
              <span className={`ml-1 text-[11.5px] tabular-nums ${state.verdict === 'ALLY' ? 'text-positive' : state.verdict === 'ENEMY' ? 'text-negative' : 'text-gold'}`}>
                {dec(state.matchupWr)}%
              </span>
            )}
          </>
        ) : startBuy.length > 0 ? (
          <>
            <span className="text-[11px] text-muted">Comece com</span>
            {startBuy.map((p) => (
              <span key={p.id} className={`relative shrink-0 rounded-md border-2 p-px ${p.status === 'wait' ? 'border-border' : 'border-positive bg-positive/20'}`}>
                <ItemIcon id={p.id} sd={sd} size={30} />
                {p.count > 1 && <span className="absolute bottom-0 right-0 rounded-tl bg-base/90 px-1 text-[10.5px] font-bold leading-tight text-text">{p.count}</span>}
              </span>
            ))}
          </>
        ) : buy ? (
          <>
            <span title={buy.full ? 'Dá para fechar o item agora' : 'Dá para comprar esta peça agora'} className="buy-glow shrink-0 rounded-md border-2 border-positive bg-positive/20 p-px">
              <ItemIcon id={buy.itemId} sd={sd} size={30} />
            </span>
          </>
        ) : state.nextItem ? (
          <>
            <ItemIcon id={state.nextItem.id} sd={sd} size={30} />
            <span className="flex items-center gap-1 text-[12.5px] font-semibold tabular-nums text-gold" title="Ouro que falta para o próximo item">
              <LolIcon id="gold" size={18} />
              {state.nextItem.missing.toLocaleString('pt-BR')}
            </span>
          </>
        ) : (
          <span className="text-[12px] text-muted">{state.build ? 'Build completa' : 'Carregando build…'}</span>
        )}
      </div>
      <span className="h-8 w-px bg-border" />
      <div className="flex items-center gap-1.5">
        {state.nextSkill && me ? <AbilityIcon champKey={me.key} skill={state.nextSkill} sd={sd} size={28} /> : <span className="text-muted">—</span>}
        {state.nextSkill && <span className="text-[13px] font-bold text-gold">{state.nextSkill}</span>}
      </div>
      {soon && (
        <>
          <span className="h-8 w-px bg-border" />
          <ObjectiveTimer o={soon} gameTime={state.gameTime} />
        </>
      )}
      {state.cs && blocks.cs && (
        <>
          <span className="h-8 w-px bg-border" />
          <span
            className={`flex items-center gap-1 whitespace-nowrap text-[13px] font-semibold tabular-nums ${state.cs.perMin >= state.cs.target ? 'text-positive' : 'text-text'}`}
            title={`CS por minuto. Meta: ${state.cs.target}`}
          >
            <LolIcon id={state.side === 'RED' ? 'minionRed' : 'minionBlue'} size={24} />
            {state.cs.perMin.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
          </span>
        </>
      )}
      {blocks.champGuide && state.champGuide && <GuideStrip g={state.champGuide} sd={sd} />}
      {blocks.enemyAdc && state.enemyAdc && (
        <>
          <EnemyAdc adc={state.enemyAdc} me={state.lane?.me ?? null} champs={champs} sd={sd} />
        </>
      )}
      <button
        type="button"
        data-interactive
        onClick={() => void window.companion.overlay.setCompact(false)}
        className="flex shrink-0 items-center gap-1 rounded-md border border-border px-2 py-1 text-[11.5px] text-muted hover:border-gold/50 hover:text-text"
        title="Abrir painel completo"
      >
        <Maximize2 size={12} />
      </button>
    </div>
  )
}

// ---------------------------------------------------------------------------

function FullPanel({
  state,
  champs,
  sd,
  settings,
  blocks,
}: {
  state: OverlayState
  champs: Record<string, ChampionSummary>
  sd: StaticData | null
  settings: Settings
  blocks: OverlayBlocks
}) {
  const me = state.myChampionKey ? champs[state.myChampionKey] : undefined
  const enemy = state.enemyKey ? champs[state.enemyKey] : undefined
  const build = state.build
  const player = state.players[state.playerIndex]
  // Radar: um inimigo aberto por vez, para caber na tela.
  const [openThreat, setOpenThreat] = useState<string | null>(null)
  const verdictTone =
    state.verdict === 'ALLY' ? 'border-positive/40 text-positive' : state.verdict === 'ENEMY' ? 'border-negative/40 text-negative' : 'border-gold/40 text-gold'

  return (
    <div className="glass flex h-full flex-col overflow-hidden rounded-2xl border border-gold/30 text-text">
      {/* Cabeçalho */}
      <header className="flex items-center gap-3 border-b border-border px-4 py-3">
        <DragHandle size={16} />
        <ChampImg champ={me} version={sd?.version ?? null} size={40} round />
        <div className="min-w-0">
          <div className="truncate text-[16px] font-semibold">
            {me?.name ?? 'Seu campeão'} {state.myLane && <>• {laneLabel[state.myLane]}</>}
            {(!state.mode || state.mode === 'SR') && (
              <>
                {' '}
                <span className="font-normal text-muted">vs</span> {enemy?.name ?? '?'}
              </>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {state.verdict !== 'UNKNOWN' && (
              <span className={`inline-block rounded border px-1.5 text-[10.5px] ${verdictTone}`}>
                {verdictLabel(state.verdict, me?.name ?? null, enemy?.name ?? null)}
                {state.matchupWr !== null && ` (${dec(state.matchupWr)}%)`}
              </span>
            )}
            {state.profileActive && <span className="rounded border border-border px-1.5 text-[10px] text-muted">Perfil do campeão</span>}
            {state.loading && <span className="rounded border border-gold/40 bg-gold/10 px-1.5 text-[10px] text-gold">Tela de carregamento</span>}
            {state.mode && state.mode !== 'SR' && <span className="rounded border border-sky-400/40 bg-sky-400/10 px-1.5 text-[10px] text-sky-300">{state.mode === 'ARAM' ? 'ARAM' : 'Arena'}</span>}
          </div>
        </div>

        <div className="mx-auto flex min-w-0 max-w-[230px] items-center gap-1 rounded-lg border border-gold/50 bg-gold/[0.06] px-1.5 py-1">
          <IconBtn title="Build anterior" onClick={() => void window.companion.overlay.cyclePlayer(-1)} disabled={state.players.length < 2}>
            <ChevronLeft size={15} />
          </IconBtn>
          <span className="flex min-w-0 items-center gap-1.5 px-1 text-[12.5px]">
            <Swords size={13} className="shrink-0 text-gold" />
            <span className="truncate">Build: {player ? player.label : 'carregando…'}</span>
            {state.players.length > 1 && (
              <span className="shrink-0 text-[10.5px] text-muted">
                {state.playerIndex + 1}/{state.players.length}
              </span>
            )}
          </span>
          <IconBtn title={`Próxima build${settings.overlayCycleShortcut ? ` (${settings.overlayCycleShortcut})` : ''}`} onClick={() => void window.companion.overlay.cyclePlayer(1)} disabled={state.players.length < 2}>
            <ChevronRight size={15} />
          </IconBtn>
        </div>

        {blocks.enemyAdc && state.enemyAdc && (
          <EnemyAdc adc={state.enemyAdc} me={state.lane?.me ?? null} champs={champs} sd={sd} small />
        )}

        <div className="flex items-center gap-1">
          <IconBtn title="Diminuir" onClick={() => void window.companion.overlay.zoom(-1)} disabled={settings.overlayScale <= 0.7}>
            <ZoomOut size={14} />
          </IconBtn>
          <IconBtn title="Aumentar" onClick={() => void window.companion.overlay.zoom(1)} disabled={settings.overlayScale >= 1.4}>
            <ZoomIn size={14} />
          </IconBtn>
        </div>
        <button
          type="button"
          data-interactive
          onClick={() => void window.companion.overlay.setCompact(true)}
          className="flex items-center gap-1.5 rounded-lg border border-border bg-surface/60 px-2.5 py-1.5 text-[12px] hover:border-gold/50"
        >
          <Minimize2 size={13} /> Compacto
        </button>
        <button
          type="button"
          data-interactive
          title={`Ocultar (${settings.overlayShortcut})`}
          onClick={() => void window.companion.overlay.hide()}
          className="flex items-center gap-1.5 rounded-lg border border-border bg-surface/60 px-2 py-1.5 text-[12px] hover:border-gold/50"
        >
          <X size={14} />
        </button>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-2 divide-x divide-border">
        {/* Coluna esquerda */}
        <div data-interactive className="flex min-h-0 flex-col gap-3 overflow-y-auto thin-scroll px-4 py-3">
          {blocks.shopping && state.shopping && <Shopping list={state.shopping} gold={state.loading ? null : state.currentGold} sd={sd} />}

          {blocks.build && (
            <Section icon={<Hammer size={13} />} title="Build Core & Inicial">
              {build ? (
                <>
                  <div className="mb-2 flex items-center gap-2">
                    <Chip label="Inicial">
                      {build.startItems.slice(0, 3).map((id, i) => (
                        <ItemIcon key={`${id}-${i}`} id={id} sd={sd} size={22} owned={state.owned.includes(id)} />
                      ))}
                    </Chip>
                    {build.boots && (
                      <Chip label="Botas">
                        <ItemIcon id={build.boots} sd={sd} size={22} owned={state.owned.includes(build.boots)} />
                      </Chip>
                    )}
                  </div>
                  <div className="flex gap-2">
                    {build.coreItems.map((id) => {
                      const owned = state.owned.includes(id)
                      const next = state.nextItem?.id === id
                      const canBuy = next && state.buyAlert?.full
                      const swap = state.swaps?.find((s) => s.active && s.to === id)
                      return (
                        <div
                          key={id}
                          className={`relative flex flex-1 flex-col items-center rounded-lg border p-1.5 ${
                            canBuy ? 'buy-glow border-positive bg-positive/10' : owned || next || swap ? 'border-gold/70 bg-gold/[0.05]' : 'border-border bg-surface/50'
                          }`}
                        >
                          <ItemIcon id={id} sd={sd} size={34} owned={owned} />
                          {swap && <span className="mt-1 text-center text-[10px] leading-tight text-gold">{swap.reason}</span>}
                          {next && state.nextItem && (
                            <span className="mt-1 rounded bg-base/80 px-1 text-[10px] tabular-nums text-gold">
                              {state.nextItem.missing === 0 ? 'Pode comprar!' : `${state.loading ? 'Custa' : 'Falta'}: ${state.nextItem.missing.toLocaleString('pt-BR')}`}
                            </span>
                          )}
                        </div>
                      )
                    })}
                  </div>
                  {state.swaps && state.swaps.length > 0 && <Swaps swaps={state.swaps} sd={sd} />}
                  {state.buyAlert && !state.buyAlert.full && !(blocks.shopping && state.shopping) && (
                    <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-gold">
                      <Bell size={11} /> Dá para comprar {sd?.items[String(state.buyAlert.itemId)]?.name ?? 'um componente'} agora
                    </div>
                  )}
                </>
              ) : (
                <Muted>Carregando a build dos Monos…</Muted>
              )}
            </Section>
          )}

          {blocks.runes && build?.runes && (state.loading || state.gameTime < RUNES_UNTIL_SEC) && (
            <Section icon={<Sparkles size={13} />} title="Runas Ativas">
              <RunesRow page={build.runes} sd={sd} compact />
            </Section>
          )}

          {blocks.skills && build && me && (
            <Section icon={<Pencil size={13} />} title={`Ordem de Skills ${build.skillPriority.length ? `• ${build.skillPriority.join(' > ')}` : ''}`}>
              <SkillLine state={state} />
            </Section>
          )}

          {blocks.champGuide && state.champGuide && <GuidePanel g={state.champGuide} sd={sd} />}

          {blocks.lane && state.lane?.enemy && (
            <LaneCompare me={state.lane.me} enemy={state.lane.enemy} champs={champs} sd={sd} cs={blocks.cs ? state.cs : null} />
          )}
          {blocks.cs && state.cs && !(blocks.lane && state.lane?.enemy) && (
            <div className="flex items-center gap-2 text-[12px]">
              <Target size={13} className="text-gold" />
              <span className={state.cs.perMin >= state.cs.target ? 'text-positive' : 'text-text'}>{dec(state.cs.perMin)} CS/min</span>
              <span className="text-muted">meta {state.cs.target}</span>
            </div>
          )}

          {blocks.spike && state.powerSpike && (
            <div className="flex items-center gap-2.5 rounded-lg border border-border bg-surface/50 px-3 py-2 text-[12px]">
              <Zap size={13} className="text-gold" />
              <span className="font-semibold uppercase tracking-wider text-gold">Spike</span>
              <span className="h-3.5 w-px bg-border" />
              <span className="min-w-0 flex-1 leading-snug">{state.powerSpike}</span>
              {state.laneGold && <GoldBar me={state.laneGold.me} enemy={state.laneGold.enemy} />}
            </div>
          )}

          {blocks.lanePlan && state.lanePlan && me && state.lanePlan.enemyKey === state.enemyKey && (
            <Section icon={<Flag size={13} />} title="Plano da Lane">
              <LanePlanCard plan={state.lanePlan} myKey={me.key} champs={champs} compact />
            </Section>
          )}

          {blocks.note && <NoteBox state={state} enemyName={enemy?.name ?? null} />}
        </div>

        {/* Coluna direita */}
        <div data-interactive className="flex min-h-0 flex-col gap-3 overflow-y-auto thin-scroll px-4 py-3">
          {blocks.timers && state.upcoming && state.upcoming.length > 0 && (
            <Section icon={<Timer size={13} />} title="Próximos objetivos">
              <div className="flex justify-around gap-1">
                {state.upcoming.slice(0, 5).map((o) => (
                  <ObjectiveTimer key={o.id} o={o} gameTime={state.gameTime} boxed />
                ))}
              </div>
            </Section>
          )}

          {blocks.botDuo && state.botDuo && <BotDuoLive duo={state.botDuo} champs={champs} sd={sd} />}
          {blocks.radar && (
            <Section icon={<Crosshair size={13} />} title={state.loading ? "Radar de Ameaças (pela comp)" : "Radar de Ameaças (ao vivo)"}>
              <div className="flex flex-col gap-1.5">
                {state.threats.map((t, i) => {
                  const id = t.championKey || t.name
                  return (
                    <ThreatRow
                      key={id}
                      t={t}
                      top={i === 0 && !state.loading}
                      open={openThreat === id}
                      onToggle={() => setOpenThreat(openThreat === id ? null : id)}
                      state={state}
                      champ={champs[t.championKey]}
                      sd={sd}
                    />
                  )
                })}
                {state.threats.length === 0 && <Muted>Aguardando dados da partida…</Muted>}
              </div>
            </Section>
          )}

          {blocks.situational && (
            <Section icon={<Star size={13} />} title="Situacionais Recomendados">
              <div className="flex flex-col gap-1.5">
                {state.situational.map((s) => (
                  <div key={s.itemId} className="flex items-center gap-2.5 rounded-lg border border-border bg-surface/50 px-2.5 py-1.5">
                    <ItemIcon id={s.itemId} sd={sd} size={26} />
                    <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium">{sd?.items[String(s.itemId)]?.name ?? s.itemId}</span>
                    <span className="shrink-0 rounded border border-gold/40 bg-gold/10 px-1.5 py-0.5 text-[10.5px] text-gold">{s.reason}</span>
                  </div>
                ))}
                {state.situational.length === 0 && <Muted>Nada urgente agora: siga a build core.</Muted>}
              </div>
            </Section>
          )}

          {blocks.resists && state.resists && (state.resists.armor.length > 0 || state.resists.mr.length > 0) && (
            <Section icon={<Shield size={13} />} title="Resistências inimigas">
              <div className="space-y-1 text-[11.5px]">
                {state.resists.armor.length > 0 && (
                  <div className="truncate">
                    <span className="text-muted">Armadura:</span> {state.resists.armor.map((r) => `${r.name}${r.count > 1 ? ` (${r.count})` : ''}`).join(', ')}
                  </div>
                )}
                {state.resists.mr.length > 0 && (
                  <div className="truncate">
                    <span className="text-muted">Resist. mágica:</span> {state.resists.mr.map((r) => `${r.name}${r.count > 1 ? ` (${r.count})` : ''}`).join(', ')}
                  </div>
                )}
                {state.resists.tip && <div className="font-medium text-gold">{state.resists.tip}</div>}
              </div>
            </Section>
          )}

          {blocks.teamGold && state.teamGold && <TeamGold tg={state.teamGold} />}

          {blocks.objectives && state.objectives && <Objectives ally={state.objectives.ally} enemy={state.objectives.enemy} />}
        </div>
      </div>
    </div>
  )
}

/** Lista de compras: peças que faltam, com o preço de cada uma e o que o ouro já paga. */
function Shopping({ list, gold, sd }: { list: ShoppingList; gold: number | null; sd: StaticData | null }) {
  const money = (n: number) => n.toLocaleString('pt-BR')
  const name = (id: number) => sd?.items[String(id)]?.name ?? String(id)
  return (
    <section className="rounded-lg border border-gold/50 bg-gold/[0.04] px-3 py-2">
      <div className="mb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-gold">
        <ShoppingCart size={13} /> {list.kind === 'start' ? 'Começo da partida' : 'Lista de compras'}
        {gold !== null && <span className="ml-auto font-normal normal-case tracking-normal text-muted">Ouro: <b className="tabular-nums text-gold">{money(gold)}</b></span>}
      </div>
      {list.itemId !== null && (
        <div className="mb-1.5 flex items-center gap-2.5">
          <ItemIcon id={list.itemId} sd={sd} size={32} />
          <div className="min-w-0 leading-tight">
            <div className="truncate text-[13px] font-semibold">{name(list.itemId)}</div>
            <div className={`text-[11.5px] tabular-nums ${list.canFinish ? 'font-semibold text-positive' : 'text-muted'}`}>
              {list.canFinish ? (
                `Dá para fechar agora por ${money(list.missing)}`
              ) : (
                <>
                  Custa <b className="text-gold">{money(list.missing)}</b>
                  {list.missing < list.total && ' (já descontado o que você tem)'}
                </>
              )}
            </div>
          </div>
        </div>
      )}
      <div className="flex flex-col gap-1">
        {list.parts.map((p, i) => {
          const buy = p.status === 'first' || p.status === 'afford'
          return (
            <div key={`${p.id}-${i}`} className={`flex items-center gap-2 rounded-md border px-2 py-1 text-[12px] ${buy ? 'border-positive/50 bg-positive/10' : 'border-border bg-surface/50'} ${p.status === 'owned' ? 'opacity-55' : ''}`}>
              <ItemIcon id={p.id} sd={sd} size={22} />
              <span className="min-w-0 flex-1 truncate">
                {name(p.id)}
                {p.count > 1 && ` x${p.count}`}
                {p.forId && <span className="text-muted"> (para {name(p.forId)})</span>}
              </span>
              {p.status === 'owned' ? (
                <span className="flex items-center gap-1 text-[11px] text-muted"><Check size={11} /> comprado</span>
              ) : (
                <>
                  <span className={`text-[11px] ${buy ? 'text-positive' : 'text-muted'}`}>{p.status === 'wait' ? 'pode esperar' : p.gain ? `+${p.gain}% de dano` : p.status === 'first' ? 'mais útil agora' : 'também dá'}</span>
                  <span className={`w-[42px] text-right font-semibold tabular-nums ${buy ? 'text-positive' : ''}`}>{money(p.price)}</span>
                </>
              )}
            </div>
          )
        })}
      </div>
      {list.save && (
        <div className="mt-1 flex items-center gap-2 px-2 text-[11.5px] text-gold">
          <ItemIcon id={list.save.id} sd={sd} size={18} />
          <span className="min-w-0 flex-1">
            Faltam {money(list.save.missing)} para {name(list.save.id)}{list.save.gain > 0 && `: +${list.save.gain}% de dano`}
          </span>
        </div>
      )}
      {list.kind === 'item' && list.combine > 0 && list.parts.length > 0 && (
        <div className="mt-1 flex justify-between px-2 text-[11px] tabular-nums text-muted">
          <span>Fechar o item</span>
          <span>{money(list.combine)}</span>
        </div>
      )}
      {list.boots && (
        <div className={`mt-1.5 flex items-center gap-2 border-t border-border pt-1.5 text-[11.5px] ${list.boots.afford ? 'text-positive' : 'text-muted'}`}>
          <ItemIcon id={list.boots.id} sd={sd} size={20} />
          <span className="min-w-0 flex-1 truncate">Não esqueça a bota: {name(list.boots.id)}</span>
          <span className="font-semibold tabular-nums">{money(list.boots.price)}</span>
        </div>
      )}
    </section>
  )
}

/** O que mudou na build por causa do time inimigo. Clicar desfaz ou refaz a troca. */
function Swaps({ swaps, sd }: { swaps: BuildSwap[]; sd: StaticData | null }) {
  const on = swaps.filter((s) => s.active).length
  return (
    <div className="mt-2">
      <div className="mb-1 text-[11px] text-muted">
        {on === 0 ? 'Build original (trocas desfeitas)' : on === 1 ? '1 item adaptado para esta partida' : `${on} itens adaptados para esta partida`}
      </div>
      <div className="flex flex-col gap-1">
        {swaps.map((s) => (
          <button
            key={s.to}
            type="button"
            data-interactive
            onClick={() => void window.companion.overlay.toggleSwap(s.to)}
            title={s.active ? 'Clique para voltar ao item original' : 'Clique para adaptar de novo'}
            className={`flex items-center gap-1.5 rounded-md border px-2 py-1 text-left text-[11.5px] hover:border-gold ${s.active ? 'border-gold/40 bg-gold/[0.06]' : 'border-border opacity-60'}`}
          >
            <ItemIcon id={s.from} sd={sd} size={18} className={s.active ? 'opacity-50 grayscale' : ''} />
            <span className="text-gold">→</span>
            <ItemIcon id={s.to} sd={sd} size={22} className={s.active ? '' : 'opacity-50 grayscale'} />
            <span className="min-w-0 flex-1 truncate">
              <span className="text-gold">{s.reason}</span> <span className="text-muted">{s.detail}</span>
            </span>
            <span className="shrink-0 text-[10.5px] text-muted">{s.active ? 'desfazer' : 'usar'}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

function SkillLine({ state }: { state: OverlayState }) {
  const build = state.build!
  const spent = Object.values(state.abilityLevels).reduce((a, b) => a + b, 0)
  const progress = skillProgress(build.skillOrder, state.abilityLevels, state.level)
  return (
    <div className="flex gap-[3px]">
      {build.skillOrder.map((skill, i) => {
        const lvl = i + 1
        const isNext = i === progress.next && spent < state.level
        const done = progress.done[i]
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
  )
}

function LaneCompare({
  me,
  enemy,
  champs,
  sd,
  cs,
}: {
  me: LaneSide
  enemy: LaneSide
  champs: Record<string, ChampionSummary>
  sd: StaticData | null
  cs: OverlayState['cs']
}) {
  const rows: { label: string; a: number; b: number; fmt?: (n: number) => string }[] = [
    { label: 'Nível', a: me.level, b: enemy.level },
    { label: 'CS', a: me.cs, b: enemy.cs },
    { label: 'KDA', a: me.kills + me.assists - me.deaths, b: enemy.kills + enemy.assists - enemy.deaths, fmt: () => '' },
    { label: 'Itens', a: me.itemGold, b: enemy.itemGold, fmt: (n) => `${dec(n / 1000)}k` },
  ]
  return (
    <section className="rounded-lg border border-border bg-surface/50 px-3 py-2">
      <div className="mb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-gold">
        <Users size={13} /> Você vs {champs[enemy.championKey]?.name ?? 'oponente'}
        {cs && (
          <span className={`ml-auto normal-case tracking-normal ${cs.perMin >= cs.target ? 'text-positive' : 'text-muted'}`}>
            {dec(cs.perMin)} CS/min <span className="text-muted">(meta {cs.target})</span>
          </span>
        )}
      </div>
      <div className="flex items-center gap-3">
        <ChampImg champ={champs[me.championKey]} version={sd?.version ?? null} size={24} round />
        <div className="grid flex-1 grid-cols-4 gap-2">
          {rows.map((r) => {
            const diff = r.a - r.b
            const tone = diff > 0 ? 'text-positive' : diff < 0 ? 'text-negative' : ''
            return (
              <div key={r.label} className="text-center">
                <div className="text-[10px] uppercase text-muted">{r.label}</div>
                <div className="text-[12px] tabular-nums">
                  {r.label === 'KDA' ? (
                    <>
                      <span className={tone}>
                        {me.kills}/{me.deaths}/{me.assists}
                      </span>
                      <span className="text-muted"> × </span>
                      {enemy.kills}/{enemy.deaths}/{enemy.assists}
                    </>
                  ) : (
                    <>
                      <span className={tone}>{(r.fmt ?? String)(r.a)}</span>
                      <span className="text-muted"> × </span>
                      {(r.fmt ?? String)(r.b)}
                    </>
                  )}
                </div>
              </div>
            )
          })}
        </div>
        <ChampImg champ={champs[enemy.championKey]} version={sd?.version ?? null} size={24} round />
      </div>
    </section>
  )
}

function TeamGold({ tg }: { tg: NonNullable<OverlayState['teamGold']> }) {
  const total = Math.max(1, tg.ally + tg.enemy)
  return (
    <Section icon={<Coins size={13} />} title="Ouro em itens">
      <div className="mb-1.5 flex items-center gap-2 text-[11.5px] tabular-nums">
        <span className="text-gold">{dec(tg.ally / 1000)}k</span>
        <span className="flex h-1.5 flex-1 overflow-hidden rounded-full bg-negative/60">
          <span className="bg-gold" style={{ width: `${(tg.ally / total) * 100}%` }} />
        </span>
        <span className="text-negative">{dec(tg.enemy / 1000)}k</span>
      </div>
      <div className="grid grid-cols-5 gap-1 text-center text-[10.5px] tabular-nums">
        {tg.lanes.map((l) => {
          const d = l.ally - l.enemy
          return (
            <div key={l.lane} className="rounded border border-border bg-surface/40 py-0.5">
              <div className="text-muted">{laneLabel[l.lane]}</div>
              <div className={d > 300 ? 'text-positive' : d < -300 ? 'text-negative' : 'text-muted'}>
                {d >= 0 ? '+' : ''}
                {dec(d / 1000)}k
              </div>
            </div>
          )
        })}
      </div>
    </Section>
  )
}

const DRAGON_PT: Record<string, string> = {
  Fire: 'Infernal',
  Earth: 'Montanha',
  Water: 'Oceano',
  Air: 'Nuvem',
  Hextech: 'Hextec',
  Chemtech: 'Quimtec',
  Elder: 'Ancião',
}

/** Um time por linha (verde = você): dragões por tipo, com o que falta para a alma, e o resto em número. */
function Objectives({ ally, enemy }: { ally: ObjectiveCount; enemy: ObjectiveCount }) {
  const count = (id: LolIconId, n: number, name: string) => (
    <span className="flex items-center gap-0.5" title={`${name}: ${n}`}>
      <LolIcon id={id} size={25} off={n === 0} />
      <span className={`text-[13.5px] font-semibold ${n === 0 ? 'text-muted/50' : ''}`}>{n}</span>
    </span>
  )
  const row = (label: string, o: ObjectiveCount, tone: string) => {
    const dragons = o.dragons.filter((d) => d !== 'Elder')
    const elders = o.dragons.length - dragons.length
    return (
      <div aria-label={label} className={`flex items-center justify-between rounded-lg border-l-4 bg-base/60 py-1 pl-2 pr-2.5 ${tone}`}>
        <span className="flex items-center">
          {dragons.slice(0, 4).map((d, i) => (
            <DragonIcon key={i} type={d} size={27} title={DRAGON_PT[d] ?? d} />
          ))}
          {Array.from({ length: Math.max(0, 4 - dragons.length) }, (_, i) => (
            <LolIcon key={`f${i}`} id="dragon" size={27} off title="Falta para a alma" />
          ))}
          {elders > 0 && (
            <span className="ml-1 flex items-center text-[13.5px] font-semibold" title={`Dragão Ancião: ${elders}`}>
              <DragonIcon type="Elder" size={27} />
              {elders}
            </span>
          )}
        </span>
        {count('baron', o.barons, 'Barão')}
        {count('herald', o.heralds, 'Arauto')}
        {count('grub', o.grubs, 'Vastilarvas')}
        {count('tower', o.towers, 'Torres')}
        {count('inhibitor', o.inhibs, 'Inibidores')}
      </div>
    )
  }
  return (
    <Section icon={<Flag size={13} />} title="Objetivos">
      <div className="space-y-1.5 tabular-nums">
        {row('Seu time', ally, 'border-l-positive')}
        {row('Inimigo', enemy, 'border-l-negative')}
      </div>
    </Section>
  )
}

/** Ouro curto: 4250 → "4,3k". */
function shortGold(n: number): string {
  return n >= 1000 ? `${(n / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}k` : String(n)
}

/** Cantinho do ADC inimigo comparado com você: KDA e ouro em itens (o jogo não informa o ouro guardado dos outros). */
function EnemyAdc({
  adc,
  me,
  champs,
  sd,
  small = false,
}: {
  adc: NonNullable<OverlayState['enemyAdc']>
  me: LaneSide | null
  champs: Record<string, ChampionSummary>
  sd: StaticData | null
  small?: boolean
}) {
  const champ = champs[adc.championKey]
  const mine = me ? champs[me.championKey] : undefined
  const diff = me ? me.itemGold - adc.itemGold : null
  const side = (p: LaneSide, c: ChampionSummary | undefined, enemy: boolean) => (
    <span className={`flex items-center ${small ? 'gap-1.5' : 'gap-2'} ${enemy ? 'flex-row-reverse text-right' : ''}`}>
      <span className={`rounded-full border-2 ${enemy ? 'border-negative' : 'border-positive'}`}>
        <ChampImg champ={c} version={sd?.version ?? null} size={small ? 26 : 32} round />
      </span>
      <span className="leading-tight">
        <span className={`block font-semibold ${small ? 'text-[12px]' : 'text-[13.5px]'}`}>
          {p.kills}
          <span className="text-muted">/</span>
          <span className="text-negative">{p.deaths}</span>
          <span className="text-muted">/</span>
          {p.assists}
        </span>
        <span className={`flex items-center gap-0.5 text-gold ${small ? 'text-[10.5px]' : 'text-[11.5px]'} ${enemy ? 'justify-end' : ''}`}>
          <LolIcon id="gold" size={small ? 12 : 14} />
          {shortGold(p.itemGold)}
        </span>
      </span>
    </span>
  )
  return (
    <div
      className={`flex shrink-0 items-center whitespace-nowrap rounded-lg bg-base/60 tabular-nums ${small ? 'gap-1.5 border border-border px-2 py-1' : 'gap-2 px-2 py-1'}`}
      title={`ADC inimigo: ${champ?.name ?? '?'} • Nível ${adc.level} • ${adc.cs} CS • ${adc.itemGold.toLocaleString('pt-BR')} de ouro em itens${me ? `\nVocê: Nível ${me.level} • ${me.cs} CS • ${me.itemGold.toLocaleString('pt-BR')} de ouro em itens` : ''}`}
    >
      {me && side(me, mine, false)}
      {diff !== null && (
        <span className={`rounded-full px-1.5 py-px font-bold text-base ${small ? 'text-[10.5px]' : 'text-[11.5px]'} ${diff > 0 ? 'bg-positive' : diff < 0 ? 'bg-negative' : 'bg-muted'}`}>
          {diff > 0 ? '+' : diff < 0 ? '−' : ''}
          {shortGold(Math.abs(diff))}
        </span>
      )}
      {side(adc, champ, true)}
    </div>
  )
}

const FACES: Record<string, LolIconId> = { dragon: 'faceDragon', elder: 'elder', grubs: 'faceGrubs', herald: 'faceHerald', baron: 'faceBaron' }

/** Retrato do objetivo com um anel que enche até ele nascer; verde = já está vivo (o mesmo tempo que o placar do jogo mostra). */
function ObjectiveTimer({ o, gameTime, boxed = false }: { o: NonNullable<OverlayState['upcoming']>[number]; gameTime: number; boxed?: boolean }) {
  const left = o.spawnAt - gameTime
  const alive = left <= 0
  const color = alive ? 'var(--color-positive)' : left <= 60 ? 'var(--color-gold)' : 'var(--color-text)'
  const size = boxed ? 50 : 38
  const stroke = boxed ? 4 : 3.5
  const r = (size - stroke) / 2
  const len = 2 * Math.PI * r
  const inhib = o.id.startsWith('inhib-')
  const lane = inhib ? /\((.+)\)/.exec(o.label)?.[1] : null
  const time = alive ? 'VIVO' : clock(left)
  return (
    <span className={`flex items-center whitespace-nowrap ${boxed ? 'min-w-[58px] flex-col gap-0.5' : 'gap-1.5'}`} title={alive ? `${o.label}: vivo` : `${o.label} em ${time}`}>
      <span className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
        <LolIcon id={FACES[o.id] ?? 'inhibitor'} size={size - stroke * 2 - 2} round={!inhib} />
        <svg width={size} height={size} className="absolute inset-0 -rotate-90" aria-hidden>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-border)" strokeWidth={stroke} />
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${len * (alive ? 1 : Math.min(1, Math.max(0.03, 1 - left / 300)))} ${len}`} />
        </svg>
      </span>
      {(boxed || !alive) && (
        <span className="text-[12.5px] font-semibold leading-tight tabular-nums" style={{ color }}>
          {time}
        </span>
      )}
      {boxed && lane && <span className={`text-[10px] leading-none ${o.label.startsWith('Seu') ? 'text-positive' : 'text-negative'}`}>{lane}</span>}
    </span>
  )
}

function Alerts({ alerts, compact }: { alerts: OverlayState['alerts']; compact: boolean }) {
  if (!alerts.length || compact) return null
  return (
    <div className="pointer-events-none fixed bottom-3 left-1/2 flex -translate-x-1/2 flex-col items-center gap-1.5">
      {alerts.map((a) => (
        <div key={a.id} className="glass rounded-lg border border-gold/60 px-3 py-1.5 text-[12px] font-medium text-gold">
          {a.text}
        </div>
      ))}
    </div>
  )
}

function ThreatRow({ t, top, open, onToggle, state, champ, sd }: { t: ThreatInfo; top: boolean; open: boolean; onToggle: () => void; state: OverlayState; champ?: ChampionSummary; sd: StaticData | null }) {
  const gold = t.goldDiff >= 0 ? `+${dec(t.goldDiff / 1000)}k ouro` : `${dec(t.goldDiff / 1000)}k ouro`
  return (
    <div className={`overflow-hidden rounded-lg border ${open || top ? 'border-gold' : 'border-border'}`}>
      <button
        type="button"
        data-interactive
        aria-expanded={open}
        title={open ? 'Fechar as dicas' : `Como jogar contra ${t.name}`}
        onClick={onToggle}
        className={`flex w-full items-center gap-2.5 px-2.5 py-1.5 text-left hover:bg-gold/[0.1] ${open || top ? 'bg-gold/[0.07]' : 'bg-surface/50'}`}
      >
        <ChampImg champ={champ} version={sd?.version ?? null} size={30} round />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[12.5px] font-semibold">
            {t.name} {t.lane && <span className="font-normal text-muted">({laneLabel[t.lane]})</span>}
          </span>
          <span className="block truncate text-[11px] text-muted">
            {state.loading ? (
              t.profile
            ) : (
              <>
                <span className="tabular-nums text-text/90">
                  {t.kills}/{t.deaths}/{t.assists}
                </span>
                {Math.abs(t.goldDiff) >= 300 && <span className={t.goldDiff > 0 ? 'text-gold' : ''}> • {gold}</span>} • {t.profile}
              </>
            )}
          </span>
        </span>
        <span className="flex gap-1">
          {t.items.slice(0, 3).map((id, i) => (
            <ItemIcon key={`${id}-${i}`} id={id} sd={sd} size={22} />
          ))}
        </span>
        <ChevronDown size={14} className={`shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <ThreatTips t={t} state={state} champ={champ} sd={sd} />}
    </div>
  )
}

/** Dicas curtas do inimigo aberto: o que evitar nas habilidades dele e como ele está nesta partida. */
function ThreatTips({ t, state, champ, sd }: { t: ThreatInfo; state: OverlayState; champ?: ChampionSummary; sd: StaticData | null }) {
  const tips = champ ? counterTips(champ.id) : []
  const facts = threatFacts(t, state, sd)
  const line = (key: string, icon: React.ReactNode, text: React.ReactNode) => (
    <div key={key} className="flex items-center gap-2.5 text-[12.5px] leading-snug">
      <span className="grid w-7 shrink-0 place-items-center">{icon}</span>
      <span>{text}</span>
    </div>
  )
  const label = 'text-[10px] font-semibold uppercase tracking-[0.1em] text-muted'
  return (
    <div className="flex flex-col gap-1.5 border-t border-gold/40 bg-base/60 px-3 py-2">
      {tips.length > 0 && <div className={label}>Como jogar contra</div>}
      {tips.map((tip) =>
        line(
          tip.key,
          tip.key === 'P' ? <PassiveIcon champKey={t.championKey} sd={sd} size={28} /> : <AbilityIcon champKey={t.championKey} skill={tip.key} sd={sd} size={28} />,
          <>
            <b className="text-gold">{tip.key === 'P' ? 'Passiva' : tip.key}</b> {tip.text}
          </>,
        ),
      )}
      {facts.length > 0 && <div className={`${label} mt-0.5`}>Nesta partida</div>}
      {facts.map((f, i) => line(`f${i}`, f.icon, f.text))}
      {!tips.length && !facts.length && <Muted>Ainda não há dicas para este campeão.</Muted>}
    </div>
  )
}

function PassiveIcon({ champKey, sd, size }: { champKey: string; sd: StaticData | null; size: number }) {
  const p = sd?.passives?.[champKey]
  if (!p || !sd)
    return (
      <span style={{ width: size, height: size }} className="flex items-center justify-center rounded bg-surface-2 text-[11px] font-bold text-gold">
        P
      </span>
    )
  return <img src={`dd://cdn/${sd.version}/img/passive/${p.image}`} alt={p.name} title={`Passiva • ${p.name}`} draggable={false} style={{ width: size, height: size }} className="rounded border border-border" />
}

/** Só fatos da partida (ouro, CS, cura, resistência); quem decide a jogada é você. */
function threatFacts(t: ThreatInfo, state: OverlayState, sd: StaticData | null): { icon: React.ReactNode; text: React.ReactNode }[] {
  if (state.loading) return []
  const out: { icon: React.ReactNode; text: React.ReactNode }[] = []
  const me = state.lane?.me ?? null
  const rival = [state.lane?.enemy, state.enemyAdc].find((x) => x && x.championKey === t.championKey)
  const done = `${t.items.length} ${t.items.length === 1 ? 'item pronto' : 'itens prontos'}`
  if (me && rival) {
    const d = me.itemGold - rival.itemGold
    out.push({
      icon: <LolIcon id="gold" size={22} />,
      text: d === 0 ? 'Vocês têm o mesmo ouro em itens.' : <>Você está <b className={d > 0 ? 'text-positive' : 'text-negative'}>{shortGold(Math.abs(d))}</b> {d > 0 ? 'na frente' : 'atrás'} em itens.</>,
    })
    out.push({ icon: <LolIcon id={state.side === 'RED' ? 'minionRed' : 'minionBlue'} size={24} />, text: `Você tem ${me.cs} de CS e ${t.name} tem ${rival.cs}.` })
  } else {
    out.push({
      icon: <LolIcon id="gold" size={22} />,
      text:
        Math.abs(t.goldDiff) < 300 ? `Está na média de ouro da partida, com ${done}.` : <>Está <b className={t.goldDiff > 0 ? 'text-negative' : 'text-positive'}>{shortGold(Math.abs(t.goldDiff))}</b> {t.goldDiff > 0 ? 'acima' : 'abaixo'} da média, com {done}.</>,
    })
  }
  const tagged = (id: number, tag: string) => Boolean(sd?.items[String(id)]?.tags.includes(tag))
  const pick = (tag: string) => [...(state.build?.coreItems ?? []), ...state.situational.map((s) => s.itemId), ...(state.build?.situational ?? [])].find((id) => tagged(id, tag))
  if (t.heals || t.profile === 'Cura Alta') {
    const has = state.owned.find((id) => tagged(id, 'AntiHeal'))
    const item = has ?? pick('AntiHeal')
    const name = item ? sd?.items[String(item)]?.name : null
    out.push({
      icon: item ? <ItemIcon id={item} sd={sd} size={26} /> : <LolIcon id="gold" size={22} off />,
      text: has ? <>Se cura muito. O seu <b>{name}</b> já corta a cura.</> : name ? <>Se cura muito. <b>{name}</b> corta a cura.</> : 'Se cura muito. Itens de anti-cura cortam isso.',
    })
  } else if (t.profile === 'Tanque/Armadura') {
    const item = pick('ArmorPenetration')
    if (item) out.push({ icon: <ItemIcon id={item} sd={sd} size={26} />, text: <>Tem bastante armadura. <b>{sd?.items[String(item)]?.name}</b> fura parte dela.</> })
  }
  return out.slice(0, 3)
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
        <div className="rounded-lg border-l-2 border-gold bg-surface/60 px-3 py-1.5 text-[12px]">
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
    <span className="flex w-[64px] shrink-0 overflow-hidden rounded-full bg-negative/60" title={`Ouro estimado: você ${me} vs ${enemy}`}>
      <span className="h-1.5 bg-gold" style={{ width: `${mine}%` }} />
    </span>
  )
}

/** Bot 2v2 ao vivo: sua dupla contra a dupla inimiga (painel completo). */
function BotDuoLive({ duo, champs, sd }: { duo: NonNullable<OverlayState['botDuo']>; champs: Record<string, ChampionSummary>; sd: StaticData | null }) {
  const diff = duo.ally.itemGold - duo.enemy.itemGold
  const icons = (d: DuoSide) => (
    <div className="flex justify-center gap-1">
      {[d.adc, d.sup].map((p, i) => (
        <ChampImg key={i} champ={p ? champs[p.championKey] : undefined} version={sd?.version ?? null} size={24} round />
      ))}
    </div>
  )
  const lv = (d: DuoSide) => [d.adc?.level, d.sup?.level].map((n) => n ?? '—').join(' · ')
  const k = (d: DuoSide) => (
    <span className="tabular-nums">
      {d.kills}/<span className="text-negative">{d.deaths}</span>/{d.assists}
    </span>
  )
  const tone = diff > 0 ? 'text-positive' : diff < 0 ? 'text-negative' : 'text-gold'
  const tip =
    diff >= 600
      ? `Dupla ${shortGold(diff)} na frente em itens.`
      : diff <= -600
        ? `Dupla ${shortGold(-diff)} atrás em itens.`
        : 'Duplas equilibradas em itens.'
  return (
    <Section icon={<Swords size={13} />} title="Bot 2v2 ao vivo">
      <div className="grid grid-cols-[1fr_52px_1fr] items-center gap-y-1 rounded-lg bg-surface/50 px-2 py-2 text-center text-[12.5px]">
        {icons(duo.ally)}
        <span className="text-[10px] uppercase tracking-wide text-muted">vs</span>
        {icons(duo.enemy)}
        <span className={`font-semibold tabular-nums ${diff > 0 ? 'text-positive' : ''}`}>{shortGold(duo.ally.itemGold)}</span>
        <span className="text-[10px] uppercase tracking-wide text-muted">ouro</span>
        <span className={`font-semibold tabular-nums ${diff < 0 ? 'text-negative' : ''}`}>{shortGold(duo.enemy.itemGold)}</span>
        {k(duo.ally)}
        <span className="text-[10px] uppercase tracking-wide text-muted">KDA</span>
        {k(duo.enemy)}
        <span className="tabular-nums">{lv(duo.ally)}</span>
        <span className="text-[10px] uppercase tracking-wide text-muted">nível</span>
        <span className="tabular-nums">{lv(duo.enemy)}</span>
      </div>
      <p className={`mt-1.5 text-[11.5px] ${tone}`}>{tip}</p>
    </Section>
  )
}

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-gold">
        {icon}
        {title}
      </h3>
      {children}
    </section>
  )
}

function Chip({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-1 items-center gap-2 rounded-lg border border-border bg-surface/50 px-2.5 py-1">
      <span className="text-[12px]">{label}</span>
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

// ---------------------------------------------------------------------------
// Conteúdo do campeão: evolução da Kai'Sa, arma do Aphelios, meta de acúmulos

function nextEvolution(k: NonNullable<OverlayChampGuide['kaisa']>) {
  return k.order.map((sk) => k.lines.find((l) => l.skill === sk)!).find((l) => l && !l.done) ?? null
}

function GuideStrip({ g, sd }: { g: OverlayChampGuide; sd: StaticData | null }) {
  const parts: React.ReactNode[] = []
  if (g.kaisa) {
    const next = nextEvolution(g.kaisa)
    const closer = next?.closers.find((c) => c.closes)
    parts.push(
      next ? (
        <span key="k" className="flex items-center gap-1.5 whitespace-nowrap text-[12px] tabular-nums" title={`${next.label}: ${next.have}${next.unit} de ${next.need}${next.unit}`}>
          <span className="font-bold text-gold">{next.skill}</span>
          {next.have}/{next.need}
          {next.unit}
          {closer && (
            <>
              <ItemIcon id={closer.id} sd={sd} size={22} />
              <span className="text-positive">fecha</span>
            </>
          )}
        </span>
      ) : (
        <span key="k" className="whitespace-nowrap text-[12px] text-positive">Evoluções completas</span>
      ),
    )
  }
  if (g.stack) {
    parts.push(
      <span key="s" className="flex flex-col whitespace-nowrap text-[11.5px] leading-tight tabular-nums" title="Meta para o minuto atual: compare com o número do seu buff">
        <span>
          Meta <b className="text-gold">~{g.stack.target}</b> {g.stack.label}
        </span>
        {g.stack.next && (
          <span className="text-muted">
            {g.stack.next.value} ~{formatMinute(g.stack.next.etaMin)}
          </span>
        )}
      </span>,
    )
  }
  if (g.aphelios?.main) parts.push(<span key="a" className="whitespace-nowrap text-[12px]">Na mão: <b className="text-gold">{g.aphelios.main}</b></span>)
  if (!parts.length) return null
  return (
    <>
      <span className="h-8 w-px bg-border" />
      <div className="flex items-center gap-3">{parts}</div>
    </>
  )
}

function GuidePanel({ g, sd }: { g: OverlayChampGuide; sd: StaticData | null }) {
  return (
    <>
      {g.kaisa && (
        <Section icon={<Zap size={13} />} title={`Evolução • build de ${g.kaisa.style} • ${g.kaisa.order.join(' → ')}`}>
          <div className="space-y-1.5">
            {g.kaisa.order.map((sk) => {
              const l = g.kaisa!.lines.find((x) => x.skill === sk)!
              const pct = Math.min(100, (l.have / Math.max(1, l.need)) * 100)
              return (
                <div key={sk} className="rounded-lg border border-border bg-surface/50 px-2.5 py-1.5 text-[12px]">
                  <div className="flex items-center gap-2">
                    <span className="w-4 font-bold text-gold">{sk}</span>
                    <div className="h-1.5 flex-1 rounded-full bg-surface-2">
                      <div className={`h-full rounded-full ${l.done ? 'bg-positive' : 'bg-gold'}`} style={{ width: `${pct}%` }} />
                    </div>
                    <span className="w-[86px] text-right tabular-nums">
                      {l.done ? (
                        <span className="text-positive">evoluído</span>
                      ) : (
                        <>
                          {l.have}/{l.need}
                          {l.unit} <span className="text-muted">({l.need - l.have})</span>
                        </>
                      )}
                    </span>
                  </div>
                  {!l.done && l.closers.length > 0 && (
                    <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 pl-6 text-[11px]">
                      {l.closers.map((c) => (
                        <span key={c.id} className={`flex items-center gap-1 ${c.closes ? 'text-positive' : 'text-muted'}`}>
                          <ItemIcon id={c.id} sd={sd} size={18} />+{c.gives}
                          {l.unit} {c.closes ? 'fecha' : 'não fecha'}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </Section>
      )}
      {g.aphelios && (
        <Section icon={<Swords size={13} />} title={g.aphelios.main ? `Arma na mão: ${g.aphelios.main}` : 'Armas do Aphelios'}>
          <div className="text-[12px] leading-snug">{g.aphelios.tip}</div>
        </Section>
      )}
      {g.stack && (
        <Section icon={<Target size={13} />} title={`Meta de ${g.stack.label}`}>
          <div className="flex items-center gap-3 text-[12px] tabular-nums">
            <span>
              Agora ({formatMinute(g.stack.minute)}): <b className="text-[14px] text-gold">~{g.stack.target}</b>
            </span>
            {g.stack.next && (
              <span className="text-muted">
                próximo marco <b className="text-text">{g.stack.next.value}</b> ({g.stack.next.label}) ~{formatMinute(g.stack.next.etaMin)}
              </span>
            )}
          </div>
          <div className="mt-1 text-[10.5px] text-muted">Compare com o número do seu buff: o jogo não informa os acúmulos para o app.</div>
        </Section>
      )}
    </>
  )
}
