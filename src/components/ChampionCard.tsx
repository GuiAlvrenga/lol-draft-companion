import { Pencil } from 'lucide-react'
import type { DragEvent } from 'react'
import { CONDITIONS, LANES, type ChampionSummary, type PoolEntry } from '../../shared/types'
import { useApp } from '../store/appStore'
import { Badge, ChampionIcon } from './ui'

const laneLabel = Object.fromEntries(LANES.map((l) => [l.id, l.label.toUpperCase()]))
const conditionLabel = Object.fromEntries(CONDITIONS.map((c) => [c.id, c.label]))

export function ChampionCard({
  entry,
  champion,
  onEdit,
  onOpen,
  onDragStart,
  onDrop,
}: {
  entry: PoolEntry
  champion?: ChampionSummary
  onEdit: () => void
  onOpen?: () => void
  onDragStart: (e: DragEvent) => void
  onDrop: (e: DragEvent) => void
}) {
  const stats = useApp((s) => s.personal[entry.championKey])
  const ref = useApp((s) => s.poolRef[entry.championKey])
  const wr = stats && stats.games > 0 ? (stats.wins / stats.games) * 100 : null

  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
      onClick={onOpen}
      title="Clique para abrir a página do campeão; arraste para trocar de tier"
      className="group relative flex cursor-pointer gap-3 rounded-lg border border-border bg-surface p-3 transition-colors hover:border-gold/40 active:cursor-grabbing"
    >
      <ChampionIcon champion={champion} size={58} className="border-gold/40" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-[15px] font-semibold">{champion?.name ?? `#${entry.championKey}`}</span>
          {entry.lanes.length > 0 && (
            <span className="shrink-0 rounded border border-border bg-surface-2 px-1.5 py-px text-[10px] font-semibold text-muted">
              {entry.lanes.map((l) => laneLabel[l]).join(' / ')}
            </span>
          )}
          <span
            className={`ml-auto shrink-0 rounded-md px-2 py-0.5 text-[12px] font-bold tabular-nums ${wr !== null ? 'bg-gold text-base' : 'bg-surface-2 text-muted'}`}
            title={wr !== null ? 'Seu win rate nas partidas recentes (Summoner\u2019s Rift)' : 'Sem partidas recentes com este campeão'}
          >
            {wr !== null ? `${Math.round(wr)}% WR` : '— WR'}
          </span>
        </div>

        <div className="mt-1 text-[11.5px] tabular-nums text-muted">
          {stats ? `${stats.games} ${stats.games === 1 ? 'Jogo' : 'Jogos'}` : '0 Jogos'}
          <span className="mx-1.5">•</span>
          <span title="Win rate do campeão no elo alto (Lolalytics), ajustado à média do elo">
            Ref: <span className="text-text">{ref ? `${ref.wr.toFixed(1)}%` : '—'}</span>
          </span>
        </div>

        {(entry.tags.length > 0 || entry.conditions.length > 0) && (
          <div className="mt-2 flex flex-wrap gap-1">
            {entry.conditions.map((c) => (
              <Badge key={c} tone="gold">
                {conditionLabel[c] ?? c}
              </Badge>
            ))}
            {entry.tags.map((t) => (
              <Badge key={t} tone="gold">
                {t}
              </Badge>
            ))}
          </div>
        )}
      </div>

      <button
        aria-label="Editar"
        onClick={(e) => {
          e.stopPropagation()
          onEdit()
        }}
        className="absolute bottom-2 right-2 grid h-6 w-6 place-items-center rounded text-muted opacity-0 transition-opacity hover:bg-surface-2 hover:text-gold group-hover:opacity-100"
      >
        <Pencil size={13} />
      </button>
    </div>
  )
}
