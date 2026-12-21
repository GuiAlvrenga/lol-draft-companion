import { Plus, Star } from 'lucide-react'
import { useMemo, useState, type DragEvent } from 'react'
import { LANES, TIERS, type Lane, type PoolEntry, type Tier } from '../../shared/types'
import { AddChampionModal } from '../components/AddChampionModal'
import { ChampionCard } from '../components/ChampionCard'
import { SettingsPanel } from '../components/SettingsPanel'
import { useApp } from '../store/appStore'

const DRAG_TYPE = 'application/x-pool-champion'

export function HubScreen() {
  const { data, championsByKey, moveEntry, dataStatus } = useApp()
  const [lane, setLane] = useState<Lane | null>(null)
  const [editing, setEditing] = useState<PoolEntry | 'new' | null>(null)
  const [dropTier, setDropTier] = useState<Tier | null>(null)

  const pool = data?.pool ?? []
  const visible = useMemo(() => (lane ? pool.filter((e) => e.lanes.includes(lane)) : pool), [pool, lane])

  const onDrop = (e: DragEvent, tier: Tier, beforeKey?: string) => {
    e.preventDefault()
    e.stopPropagation()
    setDropTier(null)
    const key = e.dataTransfer.getData(DRAG_TYPE)
    if (key) void moveEntry(key, tier, beforeKey)
  }

  return (
    <div className="flex h-full">
      <section className="min-w-0 flex-1 overflow-y-auto px-7 py-6">
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <div>
            <h1 className="text-xl font-semibold">Sua Champion Pool</h1>
            <p className="text-[12.5px] text-muted">
              {pool.length} campeões · arraste os cards para trocar de tier
            </p>
          </div>

          <div className="ml-auto flex items-center gap-1 rounded-lg border border-border bg-surface p-1">
            <LaneButton active={lane === null} onClick={() => setLane(null)}>
              Todas
            </LaneButton>
            {LANES.map((l) => (
              <LaneButton key={l.id} active={lane === l.id} onClick={() => setLane(lane === l.id ? null : l.id)}>
                {l.label}
              </LaneButton>
            ))}
          </div>

          <button
            onClick={() => setEditing('new')}
            disabled={!dataStatus?.championCount}
            title={dataStatus?.championCount ? undefined : 'Aguardando os dados do patch'}
            className="flex items-center gap-1.5 rounded-lg bg-gold px-3.5 py-2 text-[13px] font-semibold text-base transition hover:bg-gold-soft disabled:opacity-40"
          >
            <Plus size={15} strokeWidth={2.5} />
            Adicionar Campeão
          </button>
        </div>

        <div className="space-y-5">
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
                className={`rounded-xl border bg-surface/60 p-4 transition-colors ${
                  dropTier === t.id ? 'border-gold/60 bg-gold/5' : 'border-border'
                }`}
              >
                <div className="mb-3 flex items-center gap-2.5">
                  <TierMark tier={t.id} />
                  <h2 className="text-[13px] font-semibold">
                    {t.label} <span className="font-normal text-muted">({t.hint})</span>
                  </h2>
                  <span className="text-[12px] tabular-nums text-muted">{entries.length}</span>
                  <span className="ml-auto text-[11.5px] text-muted">
                    {t.id === 1 && 'Peso máximo nas recomendações'}
                    {t.id === 2 && 'Peso intermediário'}
                    {t.id === 3 && 'Bônus forte só quando a condição se cumpre'}
                  </span>
                </div>

                {entries.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border py-6 text-center text-[12.5px] text-muted">
                    {lane ? 'Nenhum campeão desta rota neste tier.' : 'Arraste um campeão para cá ou use “Adicionar Campeão”.'}
                  </div>
                ) : (
                  <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-3">
                    {entries.map((entry) => (
                      <ChampionCard
                        key={entry.championKey}
                        entry={entry}
                        champion={championsByKey[entry.championKey]}
                        onEdit={() => setEditing(entry)}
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
            )
          })}
        </div>
      </section>

      <SettingsPanel />

      {editing && (
        <AddChampionModal
          initial={editing === 'new' ? null : editing}
          defaultLane={lane}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}

function LaneButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-md px-2.5 py-1 text-[12.5px] font-medium transition-colors ${
        active ? 'bg-gold/15 text-gold' : 'text-muted hover:text-text'
      }`}
    >
      {children}
    </button>
  )
}

function TierMark({ tier }: { tier: Tier }) {
  return (
    <span className="flex gap-0.5 text-gold">
      {Array.from({ length: 4 - tier }, (_, i) => (
        <Star key={i} size={12} fill="currentColor" strokeWidth={0} />
      ))}
    </span>
  )
}
