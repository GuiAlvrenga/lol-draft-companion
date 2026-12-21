import { Search, Trash2, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { CONDITIONS, LANES, TIERS, type Lane, type PoolEntry, type SituationalCondition, type Tier } from '../../shared/types'
import { useApp } from '../store/appStore'
import { ChampionIcon } from './ui'

const SUGGESTED_TAGS = ['Forte Sinergia', 'Blind Pick', 'Counter Pick', 'Teamfight', 'Early Game', 'Late Game', 'Engage', 'Poke']

/** Normaliza para busca sem acento e sem diferenciar maiúsculas (ex.: "kaisa" acha "Kai'Sa"). */
function fold(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/gi, '')
    .toLowerCase()
}

export function AddChampionModal({
  initial,
  defaultLane,
  onClose,
}: {
  initial: PoolEntry | null
  defaultLane: Lane | null
  onClose: () => void
}) {
  const { champions, championsByKey, data, upsertEntry, removeEntry } = useApp()
  const [query, setQuery] = useState('')
  const [championKey, setChampionKey] = useState<string | null>(initial?.championKey ?? null)
  const [tier, setTier] = useState<Tier>(initial?.tier ?? 1)
  const [lanes, setLanes] = useState<Lane[]>(initial?.lanes ?? (defaultLane ? [defaultLane] : []))
  const [conditions, setConditions] = useState<SituationalCondition[]>(initial?.conditions ?? [])
  const [tags, setTags] = useState<string[]>(initial?.tags ?? [])
  const [tagDraft, setTagDraft] = useState('')

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const inPool = useMemo(() => new Set(data?.pool.map((e) => e.championKey)), [data])
  const results = useMemo(() => {
    const q = fold(query)
    return champions.filter((c) => !inPool.has(c.key) && (!q || fold(c.name).includes(q) || fold(c.id).includes(q)))
  }, [champions, query, inPool])

  const champion = championKey ? championsByKey[championKey] : undefined
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

  const addTag = (t: string) => {
    const v = t.trim()
    if (v && !tags.includes(v) && tags.length < 6) setTags([...tags, v])
    setTagDraft('')
  }

  const save = async () => {
    if (!championKey) return
    await upsertEntry({
      championKey,
      tier,
      lanes,
      conditions,
      tags,
      addedAt: initial?.addedAt ?? Date.now(),
    })
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="flex h-[min(620px,100%)] w-[min(900px,100%)] overflow-hidden rounded-xl border border-border bg-base shadow-2xl">
        {/* Busca de campeões */}
        {!initial && (
          <div className="flex w-[52%] flex-col border-r border-border">
            <div className="flex items-center gap-2 border-b border-border px-4 py-3">
              <Search size={15} className="text-muted" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar campeão…"
                className="flex-1 bg-transparent text-[14px] outline-none placeholder:text-muted/60"
              />
            </div>
            <div className="grid flex-1 auto-rows-min grid-cols-5 gap-2 overflow-y-auto p-3">
              {results.map((c) => (
                <button
                  key={c.key}
                  onClick={() => setChampionKey(c.key)}
                  className={`flex flex-col items-center gap-1 rounded-lg p-1.5 transition-colors ${
                    championKey === c.key ? 'bg-gold/15 ring-1 ring-gold' : 'hover:bg-surface'
                  }`}
                >
                  <ChampionIcon champion={c} size={52} />
                  <span className="w-full truncate text-center text-[11px] text-muted">{c.name}</span>
                </button>
              ))}
              {results.length === 0 && <p className="col-span-5 py-10 text-center text-sm text-muted">Nenhum campeão encontrado.</p>}
            </div>
          </div>
        )}

        {/* Formulário */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-center gap-3 border-b border-border px-5 py-3">
            <h2 className="text-[14px] font-semibold">{initial ? 'Editar campeão' : 'Adicionar à pool'}</h2>
            <button aria-label="Fechar" onClick={onClose} className="ml-auto grid h-7 w-7 place-items-center rounded text-muted hover:bg-surface hover:text-text">
              <X size={16} />
            </button>
          </div>

          {!champion ? (
            <div className="grid flex-1 place-items-center px-8 text-center text-sm text-muted">Escolha um campeão na lista ao lado.</div>
          ) : (
            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
              <div className="flex items-center gap-3">
                <ChampionIcon champion={champion} size={56} />
                <div>
                  <div className="text-[16px] font-semibold">{champion.name}</div>
                  <div className="text-[12px] capitalize text-muted">{champion.title}</div>
                </div>
              </div>

              <Field label="Tier">
                <div className="grid grid-cols-3 gap-2">
                  {TIERS.map((t) => (
                    <Chip key={t.id} active={tier === t.id} onClick={() => setTier(t.id)}>
                      {t.label} · {t.hint}
                    </Chip>
                  ))}
                </div>
              </Field>

              <Field label="Rotas">
                <div className="flex flex-wrap gap-2">
                  {LANES.map((l) => (
                    <Chip key={l.id} active={lanes.includes(l.id)} onClick={() => setLanes(toggle(lanes, l.id))}>
                      {l.label}
                    </Chip>
                  ))}
                </div>
              </Field>

              <Field label="Quando pickar" hint={tier === 3 ? 'O Tier 3 só ganha bônus quando uma destas condições se cumpre.' : 'Opcional.'}>
                <div className="flex flex-wrap gap-2">
                  {CONDITIONS.map((c) => (
                    <Chip key={c.id} active={conditions.includes(c.id)} onClick={() => setConditions(toggle(conditions, c.id))}>
                      {c.label}
                    </Chip>
                  ))}
                </div>
              </Field>

              <Field label="Tags do card" hint="Até 6.">
                <div className="mb-2 flex flex-wrap gap-2">
                  {SUGGESTED_TAGS.map((t) => (
                    <Chip key={t} active={tags.includes(t)} onClick={() => (tags.includes(t) ? setTags(tags.filter((x) => x !== t)) : addTag(t))}>
                      {t}
                    </Chip>
                  ))}
                  {tags
                    .filter((t) => !SUGGESTED_TAGS.includes(t))
                    .map((t) => (
                      <Chip key={t} active onClick={() => setTags(tags.filter((x) => x !== t))}>
                        {t} ×
                      </Chip>
                    ))}
                </div>
                <input
                  value={tagDraft}
                  onChange={(e) => setTagDraft(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addTag(tagDraft)}
                  maxLength={24}
                  placeholder="Tag personalizada + Enter"
                  className="w-full rounded-md border border-border bg-surface px-3 py-1.5 text-[13px] outline-none focus:border-gold/60"
                />
              </Field>
            </div>
          )}

          <div className="flex items-center gap-2 border-t border-border px-5 py-3">
            {initial && (
              <button
                onClick={async () => {
                  await removeEntry(initial.championKey)
                  onClose()
                }}
                className="flex items-center gap-1.5 rounded-md px-3 py-2 text-[13px] text-negative hover:bg-negative/10"
              >
                <Trash2 size={14} /> Remover da pool
              </button>
            )}
            <button onClick={onClose} className="ml-auto rounded-md px-3 py-2 text-[13px] text-muted hover:text-text">
              Cancelar
            </button>
            <button
              disabled={!championKey}
              onClick={save}
              className="rounded-md bg-gold px-4 py-2 text-[13px] font-semibold text-base hover:bg-gold-soft disabled:opacity-40"
            >
              {initial ? 'Salvar' : 'Adicionar'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-2 flex items-baseline gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">{label}</span>
        {hint && <span className="text-[11.5px] text-muted/70">{hint}</span>}
      </div>
      {children}
    </div>
  )
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-md border px-2.5 py-1 text-[12.5px] transition-colors ${
        active ? 'border-gold/60 bg-gold/10 text-gold' : 'border-border bg-surface text-muted hover:text-text'
      }`}
    >
      {children}
    </button>
  )
}
