import { Download, Loader2, Swords, Trophy } from 'lucide-react'
import { useState } from 'react'
import type { ImportResult, OtpPlayer } from '../../shared/types'
import { useApp } from '../store/appStore'
import { ItemIcon, itemRole, RunesRow, SkillGrid, SpellIcon, tierPt } from './build'

/** Fase 3 na tela de Draft: Top Players, Runas & Feitiços, Build e Ordem de Skills. */
export function BuildPanel({ enemyName }: { enemyName: string | null }) {
  const builds = useApp((s) => s.builds)
  const selected = useApp((s) => s.selectedPlayer)
  const selectPlayer = useApp((s) => s.selectPlayer)
  const sd = useApp((s) => s.staticData)
  const champs = useApp((s) => s.championsByKey)
  const connected = useApp((s) => s.lcu?.connected ?? false)
  const [importing, setImporting] = useState(false)
  const [result, setResult] = useState<ImportResult | null>(null)

  if (!builds) return null
  const champ = champs[builds.championKey]
  const player = builds.players[selected] ?? builds.players[0]
  const build = player?.build ?? null

  const doImport = async () => {
    setImporting(true)
    setResult(null)
    try {
      setResult(await window.companion.draft.importBuild())
    } finally {
      setImporting(false)
    }
  }

  return (
    <>
      <section>
        <h3 className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
          <Trophy size={13} /> Top Players de {champ?.name ?? '…'}
          {builds.loading && <Loader2 size={13} className="animate-spin" />}
        </h3>
        {builds.loading && builds.players.length === 0 ? (
          <div className="grid grid-cols-3 gap-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-[62px] animate-pulse rounded-xl border border-border bg-surface/60" />
            ))}
          </div>
        ) : builds.players.length === 0 ? (
          <div className="rounded-xl border border-border bg-surface/60 p-4 text-[12.5px] text-muted">
            Não achei Monos de {champ?.name ?? 'este campeão'} no Mestre+ agora. {builds.error ?? ''}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-3">
            {builds.players.slice(0, 3).map((p, i) => (
              <PlayerCard key={p.id} player={p} selected={i === selected} onClick={() => void selectPlayer(i)} />
            ))}
          </div>
        )}
      </section>

      {build && player && (
        <>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col rounded-xl border border-border bg-surface/60 p-4">
              <Title>Runas & Feitiços ({player.alias ?? player.name})</Title>
              <div className="flex flex-1 items-center justify-between gap-3">
                {build.runes ? <RunesRow page={build.runes} sd={sd} /> : <span className="text-[12px] text-muted">Sem runas</span>}
                {build.spells && (
                  <div className="flex gap-2">
                    {build.spells.map((s, i) => (
                      <div key={s} className="flex flex-col items-center gap-0.5">
                        <SpellIcon id={s} sd={sd} size={34} />
                        <span className="text-[10px] text-muted">{i === 0 ? 'D' : 'F'}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <button
                type="button"
                disabled={!connected || importing}
                onClick={() => void doImport()}
                className="mt-3 flex items-center justify-center gap-2 rounded-lg bg-gold px-3 py-2 text-[13px] font-semibold text-base transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {importing ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
                Importar Runas, Feitiços e Build
              </button>
              {!connected && <span className="mt-1.5 text-[11px] text-muted">Conecte o cliente do LoL para importar.</span>}
              {result && <span className={`mt-1.5 text-[11.5px] ${result.ok ? 'text-positive' : 'text-negative'}`}>{result.message}</span>}
            </div>

            <div className="rounded-xl border border-border bg-surface/60 p-4">
              <Title>
                Build do Player{enemyName ? ` (Vs ${enemyName})` : ''}
                <span className="ml-2 font-normal normal-case tracking-normal text-muted">• build geral dele no campeão</span>
              </Title>
              <BuildRow label="Inicial">
                {build.startItems.map((id, i) => (
                  <ItemIcon key={`${id}-${i}`} id={id} sd={sd} size={32} />
                ))}
              </BuildRow>
              <BuildRow label="Core">
                {build.boots && <ItemIcon id={build.boots} sd={sd} size={32} />}
                {build.coreItems.map((id) => (
                  <ItemIcon key={id} id={id} sd={sd} size={32} className="ring-1 ring-gold/40 rounded-md" />
                ))}
              </BuildRow>
              <BuildRow label="Situacionais">
                {build.situational.slice(0, 5).map((id) => (
                  <ItemIcon key={id} id={id} sd={sd} size={30} label={itemRole(id, sd)} />
                ))}
              </BuildRow>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-surface/60 p-4">
            <Title>Ordem de Skills: {build.skillPriority.join(' > ') || '—'}</Title>
            <SkillGrid build={build} champKey={builds.championKey} sd={sd} />
          </div>
        </>
      )}
    </>
  )
}

function PlayerCard({ player, selected, onClick }: { player: OtpPlayer; selected: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative flex items-center justify-between gap-2 rounded-xl border px-3.5 py-3 text-left transition ${
        selected ? 'border-gold bg-gold/[0.06]' : 'border-border bg-surface/60 hover:border-gold/40'
      }`}
    >
      {selected && (
        <span className="absolute -top-2 right-3 rounded bg-gold px-1.5 text-[9.5px] font-bold uppercase tracking-wide text-base">Selecionado</span>
      )}
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 truncate text-[13.5px] font-semibold">
          <Swords size={12} className="shrink-0 text-gold" />
          <span className="truncate">{player.alias ?? player.name}</span>
        </div>
        <div className="truncate text-[11.5px] text-muted">
          {player.region} • {tierPt(player.tier)} {player.lp ? `${player.lp} PDL` : ''}
        </div>
      </div>
      <div className="shrink-0 text-right">
        <div className={`text-[13.5px] font-semibold tabular-nums ${player.winRate >= 55 ? 'text-gold' : ''}`}>{Math.round(player.winRate)}% WR</div>
        <div className="text-[11.5px] tabular-nums text-muted">{player.games} Jogos</div>
      </div>
    </button>
  )
}

function Title({ children }: { children: React.ReactNode }) {
  return <div className="mb-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">{children}</div>
}

function BuildRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-2.5 flex items-start gap-3 last:mb-0">
      <span className="w-[82px] shrink-0 pt-2 text-[12px] text-muted">{label}</span>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  )
}
