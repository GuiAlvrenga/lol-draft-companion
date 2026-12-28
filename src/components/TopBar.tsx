import { patchLabel } from '../../shared/patch'
import { Download, Ghost, Gamepad2, LayoutTemplate, Minus, Square, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { GameStatus, UpdateStatus } from '../../shared/types'
import { useApp, type Screen } from '../store/appStore'
import { Toggle } from './ui'

const TABS: { id: Screen; label: string }[] = [
  { id: 'hub', label: 'Hub' },
  { id: 'champions', label: 'Campeões' },
  { id: 'draft', label: 'Draft' },
  { id: 'history', label: 'Histórico' },
  { id: 'notes', label: 'Notas' },
  { id: 'settings', label: 'Configurações' },
]

export function TopBar() {
  const { screen, setScreen, lcu, dataStatus, draft, data, updateSettings, champPage } = useApp()
  // A página do campeão acende a aba de onde você veio.
  const activeTab: Screen = screen !== 'champion' ? screen : champPage?.from === 'champions' ? 'champions' : 'hub'
  const game = useGameStatus()
  const connected = Boolean(lcu?.connected)
  const patch = dataStatus?.version ? patchLabel(dataStatus.version) : '—'

  return (
    <header className="drag relative flex h-14 shrink-0 items-center gap-4 border-b border-border bg-base px-5">
      {/* Se faltar largura, corta aqui: os botões da janela nunca saem da tela. */}
      <div className="flex h-full min-w-0 flex-1 items-center gap-4 overflow-hidden xl:gap-6">
        <div className="flex shrink-0 items-center gap-2">
          <Logo />
          <span className="text-[19px] font-bold tracking-[0.06em] text-gold">DRAFT</span>
        </div>

        <nav className="no-drag flex h-full shrink-0 items-stretch gap-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setScreen(t.id)}
              className={`relative px-2 text-[14px] xl:px-3 font-medium transition-colors ${activeTab === t.id ? 'text-gold' : 'text-muted hover:text-text'}`}
            >
              {t.label}
              {t.id === 'draft' && draft?.active && <span className="absolute right-1 top-3 h-1.5 w-1.5 rounded-full bg-gold" />}
              {activeTab === t.id && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-gold" />}
            </button>
          ))}
        </nav>

        <span
          title={lcu?.error ?? undefined}
          className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-1 text-[11.5px] ${
            connected ? 'border-positive/30 bg-positive/10 text-positive' : 'border-border bg-surface text-muted'
          }`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${connected ? 'bg-positive' : 'bg-muted/60'}`} />
          {game?.inGame ? 'Em partida' : connected ? 'LoL Conectado' : 'Aguardando LoL'}
        </span>

        <GameChip status={game} />
        <UpdateChip />

        {screen === 'draft' && data && !game?.inGame && (
          <label className="no-drag flex shrink-0 items-center gap-2 whitespace-nowrap text-[13px] font-medium">
            <Toggle label="Auto-Accept" checked={data.settings.autoAccept} onChange={(v) => void updateSettings({ autoAccept: v })} />
            Auto-Accept
          </label>
        )}

        <div className="ml-auto flex items-center gap-3">
          {connected && lcu?.summoner && !game?.inGame && (
            <span className="hidden text-[12px] text-muted xl:inline">
              {lcu.summoner.gameName}
              <span className="text-muted/60">#{lcu.summoner.tagLine}</span>
            </span>
          )}
          <span className={`${game?.inGame ? 'hidden xl:inline' : ''} whitespace-nowrap rounded-md border border-border bg-surface px-2.5 py-1 text-[11.5px] tabular-nums text-muted`}>
            {connected && !game?.inGame && lcu?.latencyMs != null && (
              <span className="hidden xl:inline">
                PING: <span className="text-text">{lcu.latencyMs} ms</span> <span className="mx-1">•</span>
              </span>
            )}
            PATCH <span className="text-text">{patch}</span>
          </span>
        </div>
      </div>

      <div className="no-drag -mr-2 flex shrink-0 items-center">
        <button aria-label="Minimizar" onClick={() => window.companion.window.minimize()} className="grid h-8 w-9 place-items-center rounded text-muted hover:bg-surface-2 hover:text-text">
          <Minus size={15} />
        </button>
        <button aria-label="Maximizar" onClick={() => window.companion.window.toggleMaximize()} className="grid h-8 w-9 place-items-center rounded text-muted hover:bg-surface-2 hover:text-text">
          <Square size={12} />
        </button>
        <button aria-label="Fechar" onClick={() => window.companion.window.close()} className="grid h-8 w-9 place-items-center rounded text-muted hover:bg-negative/80 hover:text-white">
          <X size={16} />
        </button>
      </div>
    </header>
  )
}

function Logo() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="10.5" stroke="#D4AF37" strokeWidth="1.5" />
      <path d="M8.5 5.5v13h7" stroke="#D4AF37" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function useGameStatus(): GameStatus | null {
  const [status, setStatus] = useState<GameStatus | null>(null)
  useEffect(() => {
    void window.companion.overlay.getGameStatus().then(setStatus)
    return window.companion.overlay.onGameStatus(setStatus)
  }, [])
  return status
}

/** Aparece durante a partida: mostra o atalho e abre/fecha o overlay com um clique. */
function GameChip({ status }: { status: GameStatus | null }) {
  const ghost = useApp((s) => s.data?.settings.overlayGhost ?? false)
  const updateSettings = useApp((s) => s.updateSettings)
  const [saved, setSaved] = useState(false)
  if (!status?.inGame) return null
  const open = status.mode === 'full'
  return (
    <div className="no-drag flex items-center gap-1.5">
    <button
      type="button"
      onClick={() => void window.companion.overlay.toggle()}
      title={status.shortcutOk ? `Atalho ${status.shortcut} registrado` : `O Windows não deixou registrar ${status.shortcut} (outro programa usa). Troque o atalho em Configurações → Atalhos.`}
      className={`no-drag flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-1 text-[11.5px] ${
        status.shortcutOk ? 'border-gold/40 bg-gold/10 text-gold' : 'border-negative/40 bg-negative/10 text-negative'
      }`}
    >
      <Gamepad2 size={13} />
      {open ? 'Fechar overlay' : 'Abrir overlay'} {status.shortcutOk ? `(${status.shortcut})` : '(sem atalho)'}
    </button>
      <button
        type="button"
        title={ghost ? 'Modo fantasma ligado: clique para desligar' : 'Ligar modo fantasma (o clique passa direto para o jogo)'}
        onClick={() => void updateSettings({ overlayGhost: !ghost })}
        className={`grid h-7 w-7 place-items-center rounded-md border ${ghost ? 'border-gold/50 bg-gold/15 text-gold' : 'border-border text-muted hover:text-text'}`}
      >
        <Ghost size={13} />
      </button>
      <button
        type="button"
        title="Salvar layout deste campeão (blocos e posição do overlay)"
        onClick={() => {
          void window.companion.overlay.saveProfile()
          setSaved(true)
          setTimeout(() => setSaved(false), 2000)
        }}
        aria-label="Salvar layout deste campeão"
        className="flex h-7 items-center gap-1 whitespace-nowrap rounded-md border border-border px-2 text-[11px] text-muted hover:text-text"
      >
        <LayoutTemplate size={13} /> {saved && 'Salvo!'}
      </button>
    </div>
  )
}

/** Aparece quando uma versão nova já foi baixada: um clique reinicia o app nela. */
function UpdateChip() {
  const [st, setSt] = useState<UpdateStatus | null>(null)
  useEffect(() => {
    void window.companion.updates.getStatus().then(setSt)
    return window.companion.updates.onStatus(setSt)
  }, [])
  if (st?.state !== 'ready') return null
  return (
    <button
      type="button"
      onClick={() => void window.companion.updates.restart()}
      className="no-drag flex items-center gap-1.5 rounded-md border border-positive/40 bg-positive/10 px-2 py-1 text-[11.5px] text-positive hover:brightness-125"
      title="A versão nova já foi baixada. Reinicie para usar."
    >
      <Download size={13} /> Versão {st.latest} pronta • Reiniciar
    </button>
  )
}
