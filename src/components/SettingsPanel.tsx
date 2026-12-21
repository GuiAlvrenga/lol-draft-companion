import { BarChart3, Database, Keyboard, RefreshCw, SlidersHorizontal, Zap } from 'lucide-react'
import { useEffect, useState } from 'react'
import { formatBytes, timeAgo } from '../lib/dd'
import { toAccelerator } from '../lib/accelerator'
import { useApp } from '../store/appStore'
import { STATS_TIERS, type StatsTier } from '../../shared/types'
import { Badge, SectionTitle, Toggle } from './ui'

export function SettingsPanel() {
  const { data, updateSettings, dataStatus, refreshData, lcu } = useApp()
  const [recording, setRecording] = useState(false)
  const settings = data!.settings

  useEffect(() => {
    if (!recording) return
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault()
      if (e.key === 'Escape') return setRecording(false)
      const acc = toAccelerator(e)
      if (acc) {
        void updateSettings({ overlayShortcut: acc })
        setRecording(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [recording, updateSettings])

  return (
    <aside className="w-[340px] shrink-0 overflow-y-auto rounded-xl border border-border bg-surface/60">
      <h2 className="flex items-center gap-2.5 border-b border-border px-5 py-4 text-[15px] font-semibold tracking-wide">
        <SlidersHorizontal size={17} className="text-muted" /> CONFIGURAÇÕES & DADOS
      </h2>

      <div className="space-y-4 p-4 [&>section]:rounded-lg [&>section]:border [&>section]:border-border [&>section]:bg-base/40 [&>section]:p-4">
        <section>
          <SectionTitle icon={<Keyboard size={13} />}>Overlay</SectionTitle>
          <Row label="Atalho global" hint="Mostra/oculta o overlay durante a partida">
            <button
              onClick={() => setRecording(true)}
              onBlur={() => setRecording(false)}
              className={`min-w-[92px] rounded-md border px-2.5 py-1 text-[12.5px] font-medium tabular-nums ${
                recording ? 'border-gold text-gold' : 'border-border bg-surface text-text hover:border-gold/50'
              }`}
            >
              {recording ? 'Pressione…' : settings.overlayShortcut.replace(/\+/g, ' + ')}
            </button>
          </Row>
          <Row label="Modo Compacto fixo" hint="Abre sempre na faixa mínima (item + skill)">
            <Toggle label="Modo Compacto fixo" checked={settings.overlayCompactFixed} onChange={(v) => updateSettings({ overlayCompactFixed: v })} />
          </Row>
          <p className="mt-1 text-[11.5px] text-muted/80">O overlay em si chega na Fase 4; o atalho já fica salvo.</p>
        </section>

        <section>
          <SectionTitle icon={<Zap size={13} />}>Automação do Cliente</SectionTitle>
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
          <Row label="Auto-importar Runas" hint={<Badge>Fase 3</Badge>}>
            <Toggle label="Auto-importar Runas" checked={settings.autoImportRunes} onChange={(v) => updateSettings({ autoImportRunes: v })} />
          </Row>
          <Row label="Item Set na Loja" hint={<Badge>Fase 3</Badge>}>
            <Toggle label="Item Set na Loja" checked={settings.itemSetInShop} onChange={(v) => updateSettings({ itemSetInShop: v })} />
          </Row>
        </section>

        <section>
          <SectionTitle icon={<Database size={13} />}>Dados & Patch</SectionTitle>
          <div className="mb-3 flex items-center gap-2 text-[13px]">
            Patch Atual: <span className="font-semibold text-gold">{dataStatus?.version?.split('.').slice(0, 2).join('.') ?? '—'}</span>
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

        <section>
          <SectionTitle>Cliente do LoL</SectionTitle>
          <label className="mb-1 block text-[12px] text-muted">Pasta de instalação (usada se o cliente não for detectado)</label>
          <input
            defaultValue={settings.leagueInstallPath}
            onBlur={(e) => e.target.value !== settings.leagueInstallPath && updateSettings({ leagueInstallPath: e.target.value })}
            spellCheck={false}
            className="w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-[12.5px] outline-none focus:border-gold/60"
          />
        </section>
      </div>
    </aside>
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
