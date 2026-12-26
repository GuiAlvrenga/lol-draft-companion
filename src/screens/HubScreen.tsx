import { Plus } from 'lucide-react'
import { useMemo, useState, type DragEvent } from 'react'
import { LANES, TIERS, type Lane, type PoolEntry, type Tier } from '../../shared/types'
import { championRecords, mergeMatches } from '../../shared/personal'
import { AddChampionModal } from '../components/AddChampionModal'
import { ChampionCard } from '../components/ChampionCard'
import { PatchCard } from '../components/PatchCard'
import { LaneIcon } from '../components/LaneIcon'
import { useApp } from '../store/appStore'

const DRAG_TYPE = 'application/x-pool-champion'

export function HubScreen() {
  const { data, championsByKey, moveEntry, dataStatus, openChampion } = useApp()
  const [lane, setLane] = useState<Lane | null>(null)
  const [editing, setEditing] = useState<PoolEntry | 'new' | null>(null)
  const [dropTier, setDropTier] = useState<Tier | null>(null)

  const pool = data?.pool ?? []
  const records = useMemo(() => championRecords(mergeMatches(data?.history ?? [], data?.imported ?? [])), [data?.history, data?.imported])
  const visible = useMemo(() => (lane ? pool.filter((e) => e.lanes.includes(lane)) : pool), [pool, lane])

  const onDrop = (e: DragEvent, tier: Tier, beforeKey?: string) => {
    e.preventDefault()
    e.stopPropagation()
    setDropTier(null)
    const key = e.dataTransfer.getData(DRAG_TYPE)
    if (key) void moveEntry(key, tier, beforeKey)
  }

  return (
    <div className="flex h-full gap-5 p-5">
      <section className="min-w-0 flex-1 overflow-y-auto pr-1">
        <div className="mb-4 rounded-xl border border-border bg-surface/60 px-5 py-4">
          <div className="mb-3 flex items-baseline gap-3">
            <h1 className="text-[17px] font-semibold tracking-wide">SUA CHAMPION POOL</h1>
            <span className="text-[12px] text-muted">{pool.length} campeões · clique para ver a página do campeão · arraste para trocar de tier</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {LANES.map((l) => (
              <LaneButton key={l.id} active={lane === l.id} onClick={() => setLane(lane === l.id ? null : l.id)}>
                <LaneIcon lane={l.id} />
                {l.label}
              </LaneButton>
            ))}
            <button
              onClick={() => setEditing('new')}
              disabled={!dataStatus?.championCount}
              title={dataStatus?.championCount ? undefined : 'Aguardando os dados do patch'}
              className="ml-auto flex items-center gap-1.5 rounded-lg bg-gold px-4 py-2 text-[13px] font-semibold text-base transition hover:bg-gold-soft disabled:opacity-40"
            >
              <Plus size={15} strokeWidth={2.5} />
              Adicionar Campeão
            </button>
          </div>
        </div>

        <PatchCard />

        <div className="space-y-4">
          {TIERS.map((t) => {
            const entries = visible.filter((e) => e.tier === t.id)
            return (
              <div
                key={t.id}
                onDragOver={(e) => {
                  if (!e.dataTransfer.types.includes(DRAG_TYPE)) return
                  e.preventDefault()
                  setDropTier(t.id)
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) setDropTier(null)
                }}
                onDrop={(e) => onDrop(e, t.id)}
                className={`overflow-hidden rounded-xl border transition-colors ${dropTier === t.id ? 'border-gold/60' : 'border-border'}`}
              >
                <div className={`flex items-center gap-2.5 border-b border-border px-4 py-2.5 ${t.id === 1 ? 'bg-gold/[0.07]' : 'bg-surface/80'}`}>
                  <h2 className="text-[13px] font-semibold">TIER {t.id}:</h2>
                  <span
                    className={`rounded border px-1.5 py-px text-[11px] font-semibold uppercase ${
                      t.id === 1 ? 'border-gold/50 bg-gold/10 text-gold' : 'border-border bg-surface-2 text-muted'
                    }`}
                  >
                    {t.hint}
                  </span>
                  <span className="text-[12px] text-muted">
                    {entries.length} {entries.length === 1 ? 'Campeão' : 'Campeões'} • {TIER_SUBTITLE[t.id]}
                  </span>
                </div>

                <div className={`p-3 ${dropTier === t.id ? 'bg-gold/5' : 'bg-surface/40'}`}>
                  {entries.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-border py-5 text-center text-[12.5px] text-muted">
                      {lane ? 'Nenhum campeão desta rota neste tier.' : 'Arraste um campeão para cá ou use “Adicionar Campeão”.'}
                    </div>
                  ) : (
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(270px,1fr))] gap-3">
                      {entries.map((entry) => (
                        <ChampionCard
                          key={entry.championKey}
                          entry={entry}
                          champion={championsByKey[entry.championKey]}
                          record={records[entry.championKey]}
                          onEdit={() => setEditing(entry)}
                          onOpen={() => openChampion(entry.championKey, lane && entry.lanes.includes(lane) ? lane : null)}
                          onDragStart={(e) => {
                            e.dataTransfer.setData(DRAG_TYPE, entry.championKey)
                            e.dataTransfer.effectAllowed = 'move'
                          }}
                          onDrop={(e) => onDrop(e, t.id, entry.championKey)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {editing && <AddChampionModal initial={editing === 'new' ? null : editing} defaultLane={lane} onClose={() => setEditing(null)} />}
    </div>
  )
}

const TIER_SUBTITLE: Record<Tier, string> = {
  1: 'Prioridade em Ranqueadas',
  2: 'Escolhas Seguras',
  3: 'Counter-picks (bônus só quando a condição se cumpre)',
}

function LaneButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[13px] font-medium transition-colors ${
        active ? 'border-gold bg-gold text-base' : 'border-border bg-surface text-muted hover:text-text'
      }`}
    >
      {children}
    </button>
  )
}
