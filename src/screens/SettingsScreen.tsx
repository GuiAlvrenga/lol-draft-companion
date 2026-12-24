import { patchLabel } from '../../shared/patch'
import { BarChart3, CloudDownload, Database, FolderOpen, Monitor, MonitorCog, Keyboard, LayoutGrid, RefreshCw, SlidersHorizontal, Target, Trash2, Zap } from 'lucide-react'
import { useEffect, useState } from 'react'
import { formatBytes, timeAgo } from '../lib/dd'
import { toAccelerator } from '../lib/accelerator'
import { useApp, type SettingsTopic } from '../store/appStore'
import { STACK_DEFS, STACK_MINUTES, stackTargets } from '../../shared/stackTargets'
import { OVERLAY_BLOCKS, STATS_TIERS, type Settings, type StatsTier, type UpdateStatus } from '../../shared/types'
import { SectionTitle, Toggle } from '../components/ui'
import { useSystemStatus } from '../lib/system'

type ShortcutField = 'overlayShortcut' | 'overlayCycleShortcut' | 'overlayModeShortcut'

export function SettingsScreen() {
  const { data, updateSettings, dataStatus, refreshData, lcu, championsByKey } = useApp()
  const [recording, setRecording] = useState<ShortcutField | null>(null)
  const { settingsTopic: topic, setSettingsTopic: setTopic } = useApp()
  const settings = data!.settings

  useEffect(() => {
    if (!recording) return
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault()
      if (e.key === 'Escape') return setRecording(null)
      // Backspace/Delete desliga os atalhos extras (o principal não pode ficar vazio).
      if ((e.key === 'Backspace' || e.key === 'Delete') && recording !== 'overlayShortcut') {
        void updateSettings({ [recording]: '' })
        return setRecording(null)
      }
      const acc = toAccelerator(e)
      if (acc) {
        void updateSettings({ [recording]: acc })
        setRecording(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [recording, updateSettings])

  const shortcutButton = (field: ShortcutField) => (
    <button
      onClick={() => setRecording(field)}
      onBlur={() => setRecording(null)}
      className={`min-w-[92px] rounded-md border px-2.5 py-1 text-[12.5px] font-medium tabular-nums ${
        recording === field ? 'border-gold text-gold' : 'border-border bg-surface text-text hover:border-gold/50'
      }`}
    >
      {recording === field ? 'Pressione…' : settings[field] ? settings[field].replace(/\+/g, ' + ') : 'Desligado'}
    </button>
  )

  const topics: { id: SettingsTopic; label: string; icon: React.ReactNode; hint: string; content: React.ReactNode }[] = [
    { id: 'shortcuts', label: 'Atalhos', icon: <Keyboard size={15} />, hint: 'Teclas do overlay', content: <>
        <section>
          <SectionTitle icon={<Keyboard size={13} />}>Atalhos</SectionTitle>
          <Row label="Atalho global" hint="Mostra/oculta o overlay durante a partida">
            {shortcutButton('overlayShortcut')}
          </Row>
          <Row label="Trocar build" hint="Passa para a próxima build no overlay (Backspace desliga)">
            {shortcutButton('overlayCycleShortcut')}
          </Row>
          <Row label="Faixa / painel" hint="Alterna entre a faixa fina e o painel completo (Backspace desliga)">
            {shortcutButton('overlayModeShortcut')}
          </Row>
          <p className="mt-2 text-[11.5px] text-muted/80">Clique no botão e aperte a combinação. Esc cancela.</p>
        </section>
    </> },
    { id: 'overlay', label: 'Overlay', icon: <Monitor size={15} />, hint: 'Como ele aparece na partida', content: <>
        <section>
          <SectionTitle icon={<Monitor size={13} />}>Overlay na partida</SectionTitle>
          <Row label="Abrir ao iniciar a partida" hint="O atalho pode não funcionar com o jogo em foco">
            <select
              value={settings.overlayAutoOpen}
              onChange={(e) => void updateSettings({ overlayAutoOpen: e.target.value as Settings['overlayAutoOpen'] })}
              className="rounded-md border border-border bg-surface px-2 py-1 text-[12.5px] outline-none focus:border-gold/50"
            >
              <option value="compact">Faixa fina</option>
              <option value="full">Painel completo</option>
              <option value="off">Não abrir</option>
            </select>
          </Row>
          <Row label="Tamanho" hint={`${Math.round(settings.overlayScale * 100)}%`}>
            <input
              type="range"
              min={0.7}
              max={1.4}
              step={0.1}
              value={settings.overlayScale}
              onChange={(e) => void updateSettings({ overlayScale: Number(e.target.value) })}
              className="w-[120px] accent-[#d4af37]"
            />
          </Row>
          <Row label="Opacidade do fundo" hint={`${Math.round(settings.overlayOpacity * 100)}%`}>
            <input
              type="range"
              min={0.3}
              max={1}
              step={0.05}
              value={settings.overlayOpacity}
              onChange={(e) => void updateSettings({ overlayOpacity: Number(e.target.value) })}
              className="w-[120px] accent-[#d4af37]"
            />
          </Row>
          <Row label="Modo fantasma" hint="O clique passa direto para o jogo, até nos botões">
            <Toggle label="Modo fantasma" checked={settings.overlayGhost} onChange={(v) => updateSettings({ overlayGhost: v })} />
          </Row>
          <Row label="Quando você morrer">
            <select
              value={settings.overlayDeadMode}
              onChange={(e) => void updateSettings({ overlayDeadMode: e.target.value as Settings['overlayDeadMode'] })}
              className="rounded-md border border-border bg-surface px-2 py-1 text-[12.5px] outline-none focus:border-gold/50"
            >
              <option value="always">Mostrar sempre</option>
              <option value="hideWhenDead">Esconder</option>
              <option value="onlyWhenDead">Só mostrar morto</option>
            </select>
          </Row>
          <Row label="Layout por momento" hint="Lane e skills até 14 min, depois itens e ameaças">
            <Toggle label="Layout por momento" checked={settings.overlayPhaseLayout} onChange={(v) => updateSettings({ overlayPhaseLayout: v })} />
          </Row>
          <Row label="Avisos de item inimigo" hint='Ex.: "Syndra fechou Zhonya"'>
            <Toggle label="Avisos de item inimigo" checked={settings.overlayItemAlerts} onChange={(v) => updateSettings({ overlayItemAlerts: v })} />
          </Row>
          <Row label="Adaptar build ao time inimigo" hint="Troca até 2 itens no overlay e diz contra o quê">
            <Toggle label="Adaptar build ao time inimigo" checked={settings.overlayAdaptBuild} onChange={(v) => updateSettings({ overlayAdaptBuild: v })} />
          </Row>
          <button
            type="button"
            onClick={() => void updateSettings({ overlayPositions: {} })}
            className="mt-1 text-[11.5px] text-gold hover:brightness-125"
          >
            Voltar o overlay para o canto superior esquerdo
          </button>
          <p className="mt-1 text-[11.5px] text-muted/80">Deixe o LoL em Modo Janela Sem Bordas. Arraste o overlay pela alça (⋮⋮) para mudar de lugar.</p>
        </section>

    </> },
    { id: 'blocks', label: 'Blocos do overlay', icon: <LayoutGrid size={15} />, hint: 'O que aparece e perfis', content: <>
        <section>
          <SectionTitle icon={<LayoutGrid size={13} />}>Blocos do Overlay</SectionTitle>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
            {OVERLAY_BLOCKS.map((b) => (
              <label key={b.id} className="flex cursor-pointer items-center gap-2 text-[12px]">
                <input
                  type="checkbox"
                  checked={settings.overlayBlocks[b.id]}
                  onChange={(e) => void updateSettings({ overlayBlocks: { ...settings.overlayBlocks, [b.id]: e.target.checked } })}
                  className="accent-[#d4af37]"
                />
                {b.label}
              </label>
            ))}
          </div>
          <div className="mt-3 border-t border-border pt-2.5">
            <div className="mb-1 text-[12px] font-medium">Perfis por campeão</div>
            <p className="mb-1.5 text-[11.5px] text-muted">
              Na partida, use o botão "Salvar layout deste campeão" (topo do app) para guardar os blocos e a posição atuais só para ele.
            </p>
            {Object.keys(data!.overlayProfiles).length === 0 ? (
              <span className="text-[11.5px] text-muted/70">Nenhum perfil salvo.</span>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {Object.keys(data!.overlayProfiles).map((key) => (
                  <span key={key} className="flex items-center gap-1 rounded border border-border bg-surface px-1.5 py-0.5 text-[11.5px]">
                    {championsByKey[key]?.name ?? key}
                    <button type="button" title="Remover perfil" onClick={() => void window.companion.overlay.removeProfile(key)} className="text-muted hover:text-negative">
                      <Trash2 size={11} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>

    </> },
    { id: 'goals', label: 'Metas', icon: <Target size={15} />, hint: 'CS por minuto e acúmulos', content: <>
        <section>
          <SectionTitle icon={<Target size={13} />}>Metas</SectionTitle>
          <Row label="Meta de CS por minuto">
            <input
              type="number"
              min={3}
              max={12}
              step={0.5}
              value={settings.csTarget}
              onChange={(e) => void updateSettings({ csTarget: Number(e.target.value) })}
              className="w-[64px] rounded-md border border-border bg-surface px-2 py-1 text-right text-[12.5px] tabular-nums outline-none focus:border-gold/50"
            />
          </Row>
          <StackTargetsEditor settings={settings} update={updateSettings} open />
        </section>
    </> },
    { id: 'client', label: 'Cliente do LoL', icon: <Zap size={15} />, hint: 'Aceitar fila, runas, Flash', content: <>
        <section>
          <SectionTitle icon={<Zap size={13} />}>Seleção de Campeões</SectionTitle>
          <Row
            label="Auto-Accept"
            hint={lcu?.lastAutoAcceptAt ? `Última fila aceita ${timeAgo(lcu.lastAutoAcceptAt)}` : 'Aceita a fila automaticamente'}
          >
            <Toggle label="Auto-Accept" checked={settings.autoAccept} onChange={(v) => updateSettings({ autoAccept: v })} />
          </Row>
          {settings.autoAccept && (
            <Row label="Atraso para aceitar" hint="Dá tempo de recusar manualmente">
              <select
                value={settings.autoAcceptDelayMs}
                onChange={(e) => updateSettings({ autoAcceptDelayMs: Number(e.target.value) })}
                className="rounded-md border border-border bg-surface px-2 py-1 text-[12.5px] outline-none"
              >
                {[0, 1000, 2000, 3000, 5000].map((ms) => (
                  <option key={ms} value={ms}>
                    {ms === 0 ? 'Imediato' : `${ms / 1000} s`}
                  </option>
                ))}
              </select>
            </Row>
          )}
          <Row label="Auto-importar Runas">
            <Toggle label="Auto-importar Runas" checked={settings.autoImportRunes} onChange={(v) => updateSettings({ autoImportRunes: v })} />
          </Row>
          <Row label="Flash sempre no">
            <div className="flex overflow-hidden rounded-md border border-border text-[12px]">
              {(['D', 'F'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => updateSettings({ flashKey: k })}
                  className={`px-3 py-1 ${settings.flashKey === k ? 'bg-gold text-base font-semibold' : 'text-muted hover:text-text'}`}
                >
                  {k}
                </button>
              ))}
            </div>
          </Row>
          <Row label="Item Set na Loja">
            <Toggle label="Item Set na Loja" checked={settings.itemSetInShop} onChange={(v) => updateSettings({ itemSetInShop: v })} />
          </Row>
        </section>

        <section>
          <SectionTitle icon={<FolderOpen size={13} />}>Pasta do LoL</SectionTitle>
          <label className="mb-1 block text-[12px] text-muted">Pasta de instalação (usada se o cliente não for detectado)</label>
          <input
            defaultValue={settings.leagueInstallPath}
            onBlur={(e) => e.target.value !== settings.leagueInstallPath && updateSettings({ leagueInstallPath: e.target.value })}
            spellCheck={false}
            className="w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-[12.5px] outline-none focus:border-gold/60"
          />
        </section>
    </> },
    { id: 'stats', label: 'Estatísticas', icon: <BarChart3 size={15} />, hint: 'Elo dos win rates', content: <>
        <section>
          <SectionTitle icon={<BarChart3 size={13} />}>Estatísticas</SectionTitle>
          <Row label="Elo das estatísticas" hint="Win rates de matchup e sinergia (Lolalytics)">
            <select
              value={settings.statsTier}
              onChange={(e) => updateSettings({ statsTier: e.target.value as StatsTier })}
              className="rounded-md border border-border bg-surface px-2 py-1 text-[12.5px] outline-none"
            >
              {STATS_TIERS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </Row>
          <p className="mt-1 text-[11.5px] leading-snug text-muted/80">
            Os win rates são ajustados à média do elo, então 50% significa equilibrado (no site eles aparecem cerca de 1,5 ponto acima).
          </p>
        </section>

    </> },
    { id: 'data', label: 'Dados do patch', icon: <Database size={15} />, hint: 'Cache e atualização dos dados', content: <>
        <section>
          <SectionTitle icon={<Database size={13} />}>Dados & Patch</SectionTitle>
          <div className="mb-3 flex items-center gap-2 text-[13px]">
            Patch Atual: <span className="font-semibold text-gold">{dataStatus?.version ? patchLabel(dataStatus.version) : '—'}</span>
            <span className="text-muted">•</span>
            {dataStatus?.syncing ? 'Sincronizando…' : dataStatus?.error ? 'Cache com aviso' : dataStatus?.version ? 'Cache OK' : 'Sem cache'}
            <span className={`h-2 w-2 rounded-full ${dataStatus?.error ? 'bg-negative' : dataStatus?.version ? 'bg-positive' : 'bg-muted/50'}`} />
          </div>
          <div className="rounded-lg border border-border bg-surface p-3 text-[12.5px] tabular-nums">
            <Stat label="Versão completa" value={dataStatus?.version ?? '—'} />
            <Stat label="Última sincronização" value={timeAgo(dataStatus?.lastSync ?? null)} />
            <Stat label="Campeões / Itens" value={`${dataStatus?.championCount ?? 0} / ${dataStatus?.itemCount ?? 0}`} />
            <Stat label="Cache em disco" value={formatBytes(dataStatus?.cacheBytes ?? 0)} />
            {dataStatus?.error && <p className="mt-2 text-[11.5px] leading-snug text-negative/90">{dataStatus.error}</p>}
          </div>

          <Row label="Validade do cache" hint="Depois disso, checa se saiu patch novo">
            <select
              value={settings.dataCacheTtlHours}
              onChange={(e) => updateSettings({ dataCacheTtlHours: Number(e.target.value) })}
              className="rounded-md border border-border bg-surface px-2 py-1 text-[12.5px] outline-none"
            >
              {[6, 12, 24, 72, 168].map((h) => (
                <option key={h} value={h}>
                  {h < 24 ? `${h} h` : `${h / 24} dia${h > 24 ? 's' : ''}`}
                </option>
              ))}
            </select>
          </Row>

          <button
            onClick={() => void refreshData()}
            disabled={dataStatus?.syncing}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-gold/50 py-2 text-[13px] font-semibold text-gold transition hover:bg-gold/10 disabled:opacity-50"
          >
            <RefreshCw size={14} className={dataStatus?.syncing ? 'animate-spin' : ''} />
            Atualizar Dados do Patch
          </button>
        </section>

    </> },
    { id: 'system', label: 'Windows e atualizações', icon: <MonitorCog size={15} />, hint: 'Iniciar com o Windows, versão', content: <>
        <WindowsSection settings={settings} update={updateSettings} />
        <UpdatesSection />
    </> },
  ]
  const current = topics.find((t) => t.id === topic) ?? topics[0]

  return (
    <div className="h-full overflow-y-auto px-8 py-6">
      <div className="mx-auto flex max-w-[1080px] gap-6">
        <nav className="w-[240px] shrink-0">
          <h2 className="mb-4 flex items-center gap-2.5 text-[18px] font-semibold">
            <SlidersHorizontal size={18} className="text-gold" /> Configurações
          </h2>
          <div className="space-y-1">
            {topics.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTopic(t.id)}
                className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition ${
                  t.id === current.id ? 'border-gold/50 bg-gold/10 text-gold' : 'border-transparent text-muted hover:bg-surface hover:text-text'
                }`}
              >
                <span className="shrink-0">{t.icon}</span>
                <span className="min-w-0">
                  <span className="block text-[13.5px] font-medium">{t.label}</span>
                  <span className="block truncate text-[11.5px] text-muted/80">{t.hint}</span>
                </span>
              </button>
            ))}
          </div>
        </nav>
        <div className="min-w-0 flex-1 space-y-4 [&_section]:rounded-xl [&_section]:border [&_section]:border-border [&_section]:bg-surface/60 [&_section]:p-5">
          {current.content}
        </div>
      </div>
    </div>
  )
}

function Row({ label, hint, children }: { label: string; hint?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <div className="min-w-0">
        <div className="text-[13px]">{label}</div>
        {hint && <div className="text-[11.5px] text-muted">{hint}</div>}
      </div>
      {children}
    </div>
  )
}

function Stat({ label, value, gold }: { label: string; value: string; gold?: boolean }) {
  return (
    <div className="flex justify-between py-0.5">
      <span className="text-muted">{label}</span>
      <span className={gold ? 'font-semibold text-gold' : 'text-text'}>{value}</span>
    </div>
  )
}

function UpdatesSection() {
  const [st, setSt] = useState<UpdateStatus | null>(null)
  useEffect(() => {
    void window.companion.updates.getStatus().then(setSt)
    return window.companion.updates.onStatus(setSt)
  }, [])
  if (!st) return null
  const label: Record<UpdateStatus['state'], string> = {
    idle: 'Procura sozinho ao abrir e a cada 6 h',
    checking: 'Procurando…',
    upToDate: 'Você está na versão mais nova',
    downloading: `Baixando ${st.latest} (${Math.round(st.progress * 100)}%)…`,
    ready: `Versão ${st.latest} pronta para usar`,
    error: st.error ?? 'Erro',
  }
  return (
    <section>
      <SectionTitle icon={<CloudDownload size={13} />}>Atualizações do App</SectionTitle>
      <div className="mb-2 text-[13px]">
        Versão atual: <span className="font-semibold text-gold">{st.current}</span>
      </div>
      <p className={`mb-3 text-[11.5px] ${st.state === 'error' ? 'text-negative' : st.state === 'ready' ? 'text-positive' : 'text-muted'}`}>{label[st.state]}</p>
      {st.state === 'ready' ? (
        <button
          type="button"
          onClick={() => void window.companion.updates.restart()}
          className="w-full rounded-lg bg-positive/90 px-3 py-2 text-[13px] font-semibold text-base hover:brightness-110"
        >
          Reiniciar e atualizar
        </button>
      ) : (
        <button
          type="button"
          disabled={st.state === 'checking' || st.state === 'downloading'}
          onClick={() => void window.companion.updates.check()}
          className="w-full rounded-lg border border-border px-3 py-2 text-[13px] hover:border-gold/50 disabled:opacity-50"
        >
          Procurar atualização
        </button>
      )}
    </section>
  )
}

function WindowsSection({ settings, update }: { settings: Settings; update: (p: Partial<Settings>) => Promise<void> }) {
  const st = useSystemStatus()
  if (!st?.windows) return null
  return (
    <section>
      <SectionTitle icon={<MonitorCog size={13} />}>Windows</SectionTitle>
      <Row
        label="Modo administrador"
        hint={st.elevated ? 'Ativo: o Ctrl+X funciona dentro do jogo' : 'Sem ele, o LoL bloqueia o Ctrl+X com o jogo em foco'}
      >
        {st.elevated ? (
          <span className="rounded-md border border-positive/40 bg-positive/10 px-2 py-1 text-[11.5px] font-semibold text-positive">Ativo</span>
        ) : (
          <button
            type="button"
            disabled={st.busy}
            onClick={() => void window.companion.system.enableAdmin()}
            className="rounded-md bg-gold px-2.5 py-1 text-[12px] font-semibold text-base hover:brightness-110 disabled:opacity-60"
          >
            {st.busy ? 'Aguardando…' : 'Ativar'}
          </button>
        )}
      </Row>
      {st.error && <p className="pb-1 text-[11.5px] text-negative">{st.error}</p>}
      <Row label="Abrir com o Windows" hint="Fica escondido perto do relógio até o LoL abrir">
        <Toggle label="Abrir com o Windows" checked={settings.startWithWindows} onChange={(v) => void update({ startWithWindows: v })} />
      </Row>
      <Row label="Aparecer quando o LoL abrir">
        <Toggle label="Aparecer quando o LoL abrir" checked={settings.showOnLolOpen} onChange={(v) => void update({ showOnLolOpen: v })} />
      </Row>
      <Row label="O X só esconde o app" hint="Para fechar de vez: ícone perto do relógio, Sair">
        <Toggle label="O X só esconde o app" checked={settings.closeToTray} onChange={(v) => void update({ closeToTray: v })} />
      </Row>
    </section>
  )
}

/** Metas de acúmulo por campeão (10/15/20/30 min): você ajusta as que quiser. */
function StackTargetsEditor({ settings, update, open: initialOpen = false }: { settings: Settings; update: (p: Partial<Settings>) => Promise<void>; open?: boolean }) {
  const [open, setOpen] = useState(initialOpen)
  const [id, setId] = useState(STACK_DEFS[0].id)
  const def = STACK_DEFS.find((d) => d.id === id)!
  const values = stackTargets(def, settings.stackTargets)
  const custom = Boolean(settings.stackTargets[id])
  const set = (i: number, v: number) => {
    const next = [...values]
    next[i] = Math.max(0, Math.round(v) || 0)
    void update({ stackTargets: { ...settings.stackTargets, [id]: next } })
  }
  const reset = () => {
    const rest = { ...settings.stackTargets }
    delete rest[id]
    void update({ stackTargets: rest })
  }
  return (
    <div className="mt-1 rounded-md border border-border/70 px-2.5 py-2">
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full items-center text-[12.5px]">
        Metas de acúmulo (Smolder, Senna, Nasus…)
        <span className="ml-auto text-muted">{open ? '−' : '+'}</span>
      </button>
      {open && (
        <div className="mt-2 space-y-2">
          <select
            value={id}
            onChange={(e) => setId(e.target.value)}
            className="w-full rounded-md border border-border bg-surface px-2 py-1 text-[12.5px] outline-none focus:border-gold/50"
          >
            {STACK_DEFS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.unit}){settings.stackTargets[d.id] ? ' • ajustado' : ''}
              </option>
            ))}
          </select>
          <div className="grid grid-cols-4 gap-1.5">
            {STACK_MINUTES.map((m, i) => (
              <label key={m} className="text-center text-[11px] text-muted">
                {m} min
                <input
                  type="number"
                  min={0}
                  value={values[i]}
                  onChange={(e) => set(i, Number(e.target.value))}
                  className="mt-0.5 w-full rounded-md border border-border bg-surface px-1.5 py-1 text-center text-[12.5px] tabular-nums text-text outline-none focus:border-gold/50"
                />
              </label>
            ))}
          </div>
          {custom && (
            <button type="button" onClick={reset} className="text-[11.5px] text-gold hover:brightness-125">
              Voltar ao padrão ({def.defaults.join(' / ')})
            </button>
          )}
        </div>
      )}
    </div>
  )
}
