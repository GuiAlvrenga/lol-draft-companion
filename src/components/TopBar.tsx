import { Minus, Square, X } from 'lucide-react'
import { useApp, type Screen } from '../store/appStore'

const TABS: { id: Screen; label: string }[] = [
  { id: 'hub', label: 'Hub' },
  { id: 'draft', label: 'Draft' },
  { id: 'notes', label: 'Notas' },
]

export function TopBar() {
  const { screen, setScreen, lcu, dataStatus } = useApp()
  const connected = Boolean(lcu?.connected)
  const patch = dataStatus?.version ? dataStatus.version.split('.').slice(0, 2).join('.') : '—'

  return (
    <header className="drag flex h-12 shrink-0 items-center gap-6 border-b border-border bg-base px-4">
      <div className="flex items-center gap-2">
        <div className="h-4 w-1 rounded-full bg-gold" />
        <span className="text-[15px] font-bold tracking-[0.28em] text-gold">DRAFT</span>
      </div>

      <nav className="no-drag flex h-full items-stretch gap-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setScreen(t.id)}
            className={`relative px-3 text-[13px] font-medium transition-colors ${
              screen === t.id ? 'text-text' : 'text-muted hover:text-text'
            }`}
          >
            {t.label}
            {screen === t.id && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-gold" />}
          </button>
        ))}
      </nav>

      <div className="ml-auto flex items-center gap-4 text-[12px] tabular-nums text-muted">
        <span className="flex items-center gap-2" title={lcu?.error ?? undefined}>
          <span className={`h-2 w-2 rounded-full ${connected ? 'bg-positive shadow-[0_0_8px] shadow-positive/60' : 'bg-muted/50'}`} />
          <span className={connected ? 'text-text' : ''}>{connected ? 'LoL Conectado' : 'Aguardando LoL'}</span>
        </span>
        {connected && lcu?.summoner && (
          <span className="hidden text-muted lg:inline">
            {lcu.summoner.gameName}
            <span className="text-muted/60">#{lcu.summoner.tagLine}</span>
          </span>
        )}
        {connected && lcu?.region && <span>{lcu.region}</span>}
        {connected && lcu?.latencyMs != null && <span title="Latência até o cliente do LoL">{lcu.latencyMs} ms</span>}
        <span>
          Patch <span className="text-text">{patch}</span>
        </span>
      </div>

      <div className="no-drag -mr-2 flex items-center">
        <button aria-label="Minimizar" onClick={() => window.companion.window.minimize()} className="grid h-8 w-9 place-items-center rounded text-muted hover:bg-surface-2 hover:text-text">
          <Minus size={14} />
        </button>
        <button aria-label="Maximizar" onClick={() => window.companion.window.toggleMaximize()} className="grid h-8 w-9 place-items-center rounded text-muted hover:bg-surface-2 hover:text-text">
          <Square size={12} />
        </button>
        <button aria-label="Fechar" onClick={() => window.companion.window.close()} className="grid h-8 w-9 place-items-center rounded text-muted hover:bg-negative/80 hover:text-white">
          <X size={15} />
        </button>
      </div>
    </header>
  )
}
