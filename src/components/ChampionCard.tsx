import { GripVertical, Pencil } from 'lucide-react'
import type { DragEvent } from 'react'
import { CONDITIONS, LANES, type ChampionSummary, type PoolEntry } from '../../shared/types'
import { useApp } from '../store/appStore'
import { Badge, ChampionIcon } from './ui'

const laneLabel = Object.fromEntries(LANES.map((l) => [l.id, l.label]))
const conditionLabel = Object.fromEntries(CONDITIONS.map((c) => [c.id, c.label]))

export function ChampionCard({
  entry,
  champion,
  onEdit,
  onDragStart,
  onDrop,
}: {
  entry: PoolEntry
  champion?: ChampionSummary
  onEdit: () => void
  onDragStart: (e: DragEvent) => void
  onDrop: (e: DragEvent) => void
}) {
  const stats = useApp((s) => s.personal[entry.championKey])
  const wr = stats && stats.games > 0 ? (stats.wins / stats.games) * 100 : null

  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
      onDoubleClick={onEdit}
      className="group relative flex cursor-grab gap-3 rounded-lg border border-border bg-surface p-3 transition-colors hover:border-gold/40 active:cursor-grabbing"
    >
      <ChampionIcon champion={champion} size={52} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span className="truncate text-[14px] font-semibold">{champion?.name ?? `#${entry.championKey}`}</span>
          <span className="truncate text-[11px] text-muted">{entry.lanes.map((l) => laneLabel[l]).join(' · ') || 'Sem rota'}</span>
        </div>

        <div className="mt-0.5 flex items-center gap-3 text-[11.5px] tabular-nums">
          {wr !== null ? (
            <span title="Partidas recentes no Summoner's Rift (histórico do cliente)">
              <span className={wr >= 52 ? 'text-positive' : wr <= 48.4 ? 'text-negative' : 'text-text'}>{wr.toFixed(1)}%</span>
              <span className="text-muted"> WR · {stats!.games}j</span>
            </span>
          ) : (
            <span className="text-muted">Sem partidas recentes</span>
          )}
          <span className="text-muted" title="Win rate de referência (elo alto) chega na Fase 2">
            Ref. —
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
              <Badge key={t}>{t}</Badge>
            ))}
          </div>
        )}
      </div>

      <div className="absolute right-1.5 top-1.5 flex opacity-0 transition-opacity group-hover:opacity-100">
        <button aria-label="Editar" onClick={onEdit} className="grid h-6 w-6 place-items-center rounded text-muted hover:bg-surface-2 hover:text-gold">
          <Pencil size={13} />
        </button>
        <span className="grid h-6 w-5 place-items-center text-muted/60">
          <GripVertical size={13} />
        </span>
      </div>
    </div>
  )
}
