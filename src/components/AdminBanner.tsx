import { ShieldCheck } from 'lucide-react'
import { useSystemStatus } from '../lib/system'
import { useApp } from '../store/appStore'

/**
 * Aviso no topo enquanto o modo administrador não está ativo: sem ele, o LoL
 * não deixa o Ctrl+X chegar ao app com o jogo em foco.
 */
export function AdminBanner() {
  const st = useSystemStatus()
  const dismissed = useApp((s) => s.data?.settings.adminPromptDismissed ?? true)
  const updateSettings = useApp((s) => s.updateSettings)
  if (!st?.windows || st.elevated || dismissed) return null
  return (
    <div className="flex items-center gap-3 border-b border-gold/30 bg-gold/10 px-5 py-2.5 text-[12.5px]">
      <ShieldCheck size={16} className="shrink-0 text-gold" />
      <div className="min-w-0 flex-1">
        <span className="font-semibold text-gold">Ativar o Ctrl+X dentro do jogo e abrir junto com o LoL.</span>{' '}
        <span className="text-muted">
          O LoL bloqueia atalhos de apps comuns. O Windows vai pedir permissão uma vez; depois o app abre sozinho como administrador.
        </span>
        {st.error && <div className="mt-0.5 text-negative">{st.error}</div>}
      </div>
      <button
        type="button"
        disabled={st.busy}
        onClick={() => void window.companion.system.enableAdmin()}
        className="shrink-0 rounded-md bg-gold px-3 py-1.5 text-[12.5px] font-semibold text-base hover:brightness-110 disabled:opacity-60"
      >
        {st.busy ? 'Aguardando o Windows…' : 'Ativar'}
      </button>
      <button
        type="button"
        onClick={() => void updateSettings({ adminPromptDismissed: true })}
        className="shrink-0 rounded-md px-2 py-1.5 text-[12px] text-muted hover:text-text"
      >
        Agora não
      </button>
    </div>
  )
}
