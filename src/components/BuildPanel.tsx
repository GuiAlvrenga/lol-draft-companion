import { BarChart3, ChevronDown, ChevronUp, Crosshair, Download, Loader2, Shield, Star, Swords, TrendingUp, Trophy } from 'lucide-react'
import { useState } from 'react'
import type { ImportResult, OtpPlayer } from '../../shared/types'
import { orderSpells } from '../../shared/types'
import { useApp } from '../store/appStore'
import { StylePicker } from './StylePicker'
import { ItemIcon, itemRole, RunesRow, SkillGrid, SpellIcon, tierPt } from './build'

/** Fase 3 na tela de Draft: Top Players, Runas & Feitiços, Build e Ordem de Skills. */
export function BuildPanel({ enemyName }: { enemyName: string | null }) {
  const builds = useApp((s) => s.builds)
  const selected = useApp((s) => s.selectedPlayer)
  const selectPlayer = useApp((s) => s.selectPlayer)
  const sd = useApp((s) => s.staticData)
  const flashKey = useApp((s) => s.data?.settings.flashKey ?? 'D')
  const champs = useApp((s) => s.championsByKey)
  const connected = useApp((s) => s.lcu?.connected ?? false)
  const openChampion = useApp((s) => s.openChampion)
  const [importing, setImporting] = useState(false)
  const [result, setResult] = useState<ImportResult | null>(null)
  const [showAll, setShowAll] = useState(false)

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
      <StylePicker />
      <section>
        <h3 className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
          <Trophy size={13} /> Builds de {champ?.name ?? '…'}
          {builds.loading && <Loader2 size={13} className="animate-spin" />}
          {champ && (
            <button
              type="button"
              onClick={() => openChampion(champ.key, builds.lane ?? null)}
              className="normal-case tracking-normal text-muted underline decoration-dotted underline-offset-2 hover:text-gold"
            >
              ver página do campeão
            </button>
          )}
          {builds.players.length > 4 && (
            <button type="button" onClick={() => setShowAll((v) => !v)} className="ml-auto flex items-center gap-1 normal-case tracking-normal text-gold hover:brightness-125">
              {showAll ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
              {showAll ? 'Mostrar menos' : `Ver todas (${builds.players.length})`}
            </button>
          )}
        </h3>
        {builds.loading && builds.players.length === 0 ? (
          <div className="grid grid-cols-4 gap-2.5">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-[62px] animate-pulse rounded-xl border border-border bg-surface/60" />
            ))}
          </div>
        ) : builds.players.length === 0 ? (
          <div className="rounded-xl border border-border bg-surface/60 p-4 text-[12.5px] text-muted">
            {builds.mode && builds.mode !== 'SR' ? builds.error : <>Não achei Monos de {champ?.name ?? 'este campeão'} no Mestre+ agora. {builds.error ?? ''}</>}
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-2.5">
            {builds.players.slice(0, showAll ? undefined : 4).map((p, i) => (
              <PlayerCard
                key={p.id}
                player={p}
                selected={i === selected}
                onClick={() => void selectPlayer(i)}
                onFavorite={() => void window.companion.draft.toggleFavorite(i)}
              />
            ))}
          </div>
        )}
      </section>

      {build && player && (
        <>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col rounded-xl border border-border bg-surface/60 p-4">
              <Title>Runas & Feitiços ({player.kind === 'Mais popular' ? 'mais popular' : (player.alias ?? player.name)})</Title>
              {builds.mode === 'ARENA' && <p className="mb-2 text-[11.5px] text-muted">Na Arena não tem runas nem feitiços: o botão importa só os itens.</p>}
              <div className="flex flex-1 items-center justify-between gap-3">
                {build.runes ? <RunesRow page={build.runes} sd={sd} /> : <span className="text-[12px] text-muted">Sem runas</span>}
                {build.spells && (
                  <div className="flex gap-2">
                    {orderSpells(build.spells, flashKey).map((s, i) => (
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
                {builds.mode === 'ARENA' ? 'Importar Itens da Arena' : 'Importar Runas, Feitiços e Build'}
              </button>
              {!connected && <span className="mt-1.5 text-[11px] text-muted">Conecte o cliente do LoL para importar.</span>}
              {result && <span className={`mt-1.5 text-[11.5px] ${result.ok ? 'text-positive' : 'text-negative'}`}>{result.message}</span>}
            </div>

            <div className="rounded-xl border border-border bg-surface/60 p-4">
              <Title>
                {['Mono', 'Main', 'Especialista'].includes(player.kind) ? 'Build do Player' : 'Build'}
                {enemyName ? ` (Vs ${enemyName})` : ''}
                <span className="ml-2 font-normal normal-case tracking-normal text-muted">
                  • {buildSubtitle(player, builds.mode ?? 'SR')}
                </span>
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

          {build.skillOrder.length > 0 && (
            <div className="rounded-xl border border-border bg-surface/60 p-4">
              <Title>Ordem de Skills: {build.skillPriority.join(' > ') || '—'}</Title>
              <SkillGrid build={build} champKey={builds.championKey} sd={sd} />
            </div>
          )}
        </>
      )}
    </>
  )
}

function buildSubtitle(player: OtpPlayer, mode: string): string {
  if (player.kind === 'Favorita') return 'sua build salva'
  if (player.kind === 'Vs oponente') return 'a mais jogada nessa matchup, no seu elo'
  if (mode === 'ARAM') return player.kind === 'Maior WR' ? 'a de maior win rate no ARAM' : 'a mais jogada no ARAM'
  if (mode === 'ARENA') return 'escolhida por quantas pessoas usam'
  if (player.kind === 'Mais popular') return 'o que os Monos mais usam'
  if (player.kind === 'Estilo') return 'o que os Monos usam nesse estilo'
  return 'build geral dele no campeão'
}

const KIND_STYLE: Record<string, string> = {
  Favorita: 'border-gold/60 bg-gold/15 text-gold',
  'Vs oponente': 'border-violet-400/50 bg-violet-400/10 text-violet-300',
  'Mais popular': 'border-sky-400/40 bg-sky-400/10 text-sky-300',
  'Maior WR': 'border-positive/40 bg-positive/10 text-positive',
  Estilo: 'border-orange-400/40 bg-orange-400/10 text-orange-300',
  Mono: 'border-gold/40 bg-gold/10 text-gold',
  Main: 'border-border bg-surface-2 text-text',
  Especialista: 'border-border bg-surface-2 text-muted',
}

const KIND_HINT: Record<string, string> = {
  Favorita: 'A build que você salvou para este campeão',
  'Vs oponente': 'A build mais jogada contra o seu oponente de rota (Lolalytics, no elo escolhido)',
  'Mais popular': 'Junta o que os Monos mais usam (runas, itens e skills)',
  'Maior WR': 'O player com maior win rate (com amostra mínima)',
  Estilo: 'Junta as partidas dos Monos nesse estilo de build',
  Mono: 'Joga quase só esse campeão (60%+ das partidas)',
  Main: 'Campeão principal dele (30%+ das partidas)',
  Especialista: 'Joga bem o campeão, mas varia de pick',
}

function PlayerCard({ player, selected, onClick, onFavorite }: { player: OtpPlayer; selected: boolean; onClick: () => void; onFavorite: () => void }) {
  const aggregated = player.kind === 'Mais popular' || player.kind === 'Favorita' || player.kind === 'Vs oponente' || !player.tier
  const icon =
    player.kind === 'Vs oponente' ? <Crosshair size={12} className="shrink-0 text-violet-300" /> : player.kind === 'Mais popular' ? <BarChart3 size={12} className="shrink-0 text-sky-300" /> : player.kind === 'Maior WR' ? <TrendingUp size={12} className="shrink-0 text-positive" /> : player.kind === 'Favorita' ? <Star size={12} className="shrink-0 fill-gold text-gold" /> : <Swords size={12} className="shrink-0 text-gold" />
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => e.key === 'Enter' && onClick()}
      className={`relative cursor-pointer rounded-xl border px-3 py-2.5 text-left transition ${
        selected ? 'border-gold bg-gold/[0.06]' : 'border-border bg-surface/60 hover:border-gold/40'
      }`}
    >
      {selected && <span className="absolute -top-2 right-3 rounded bg-gold px-1.5 text-[9.5px] font-bold uppercase tracking-wide text-base">Selecionado</span>}
      <div className="flex items-center gap-1.5">
        {icon}
        <span className="truncate text-[13px] font-semibold">{player.alias ?? player.name}</span>
        <button
          type="button"
          title={player.kind === 'Favorita' ? 'Remover dos favoritos' : 'Salvar como favorita'}
          onClick={(e) => {
            e.stopPropagation()
            onFavorite()
          }}
          className="ml-auto shrink-0 text-muted hover:text-gold"
        >
          <Star size={13} className={player.kind === 'Favorita' ? 'fill-gold text-gold' : ''} />
        </button>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-1">
        <span title={KIND_HINT[player.kind]} className={`rounded border px-1.5 text-[10px] font-medium ${KIND_STYLE[player.kind]}`}>
          {player.kind}
          {player.kind === 'Maior WR' && (player.alias ?? player.name) !== 'Maior WR' && player.tier ? ` • ${player.alias ?? player.name}` : ''}
        </span>
        {player.proStreamer && <span className="rounded border border-border px-1.5 text-[10px] text-muted">{player.proStreamer}</span>}
        {player.vsComp && (
          <span className="flex items-center gap-0.5 rounded border border-positive/40 bg-positive/10 px-1.5 text-[10px] text-positive">
            <Shield size={9} /> {player.vsComp}
          </span>
        )}
      </div>
      <div className="mt-1 flex items-end justify-between text-[11px] tabular-nums">
        <span className="truncate text-muted">
          {aggregated ? player.region : `${player.region} • ${tierPt(player.tier)}${player.lp ? ` ${player.lp} PDL` : ''}`}
          {player.playRate !== null && !aggregated && ` • ${Math.round(player.playRate * 100)}% no campeão`}
        </span>
        <span className="shrink-0 pl-2 text-right">
          {/* A Riot proíbe mostrar taxa de vitória de itens da Arena. */}
          {player.region !== 'Arena' && (
            <>
              <span className={`font-semibold ${player.winRate >= 55 ? 'text-gold' : 'text-text'}`}>{Math.round(player.winRate)}%</span>
              <span className="text-muted"> • </span>
            </>
          )}
          <span className="text-muted">{player.games.toLocaleString('pt-BR')}j</span>
        </span>
      </div>
    </div>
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
