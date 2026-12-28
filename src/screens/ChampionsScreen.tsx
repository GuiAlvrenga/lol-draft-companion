import { Search, Star, X } from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { LANES, type ChampionIndex, type ChampionLane, type ChampionSummary, type Lane } from '../../shared/types'
import { LaneIcon } from '../components/LaneIcon'
import { ChampionIcon } from '../components/ui'
import { dec, laneLong } from '../lib/format'
import { useApp, type ChampionSort } from '../store/appStore'

const SORTS: { id: ChampionSort; label: string }[] = [
  { id: 'name', label: 'Nome' },
  { id: 'wr', label: 'Win rate' },
  { id: 'games', label: 'Mais jogados' },
]

/** "Kai'Sa" e "kaisa", "Séraphine" e "seraphine" dão no mesmo. */
const plain = (s: string) => s.normalize('NFD').replace(/[^a-zA-Z0-9]/g, '').toLowerCase()

/** Todos os campeões do jogo; clicar abre a página com as matchups. */
export function ChampionsScreen() {
  const { champions, data, champList, setChampList, openChampion } = useApp()
  const { query, lane, sort } = champList
  const [index, setIndex] = useState<ChampionIndex | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const pool = useMemo(() => new Set((data?.pool ?? []).map((e) => e.championKey)), [data?.pool])
  const statsTier = data?.settings.statsTier

  useEffect(() => {
    let alive = true
    window.companion.champ
      .getIndex()
      .then((i) => alive && setIndex(i))
      .catch(() => alive && setIndex({}))
    return () => {
      alive = false
    }
  }, [statsTier, champions.length])

  const list = useMemo(() => {
    const q = plain(query)
    const rows = champions
      .filter((c) => (!q || plain(c.name).includes(q) || plain(c.id).includes(q)) && (!lane || index?.[c.key]?.filters.includes(lane)))
      .map((champion) => {
        const lanes = index?.[champion.key]?.lanes ?? []
        return { champion, lanes, stat: (lane ? lanes.find((l) => l.lane === lane) : lanes[0]) ?? null }
      })
    const byName = (a: { champion: ChampionSummary }, b: { champion: ChampionSummary }) => a.champion.name.localeCompare(b.champion.name, 'pt-BR')
    if (sort === 'name') return rows.sort(byName)
    const value = (r: (typeof rows)[number]) => (r.stat ? r.stat[sort] : -1)
    return rows.sort((a, b) => value(b) - value(a) || byName(a, b))
  }, [champions, index, query, lane, sort])

  // Volta para o mesmo ponto da lista depois de abrir um campeão.
  const loaded = index !== null
  useLayoutEffect(() => {
    if (loaded && scroller.current) scroller.current.scrollTop = useApp.getState().champList.scroll
  }, [loaded])

  const filter = (patch: Parameters<typeof setChampList>[0]) => {
    setChampList({ ...patch, scroll: 0 })
    if (scroller.current) scroller.current.scrollTop = 0
  }
  const open = (key: string) => {
    setChampList({ scroll: scroller.current?.scrollTop ?? 0 })
    openChampion(key, lane)
  }

  return (
    <div className="flex h-full flex-col p-5">
      <div className="mb-4 shrink-0 rounded-xl border border-border bg-surface/60 px-5 py-4">
        <div className="mb-3 flex items-baseline gap-3">
          <h1 className="text-[17px] font-semibold tracking-wide">CAMPEÕES</h1>
          <span className="text-[12px] text-muted">
            {list.length} {list.length === 1 ? 'campeão' : 'campeões'} · clique para ver as matchups
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex w-[220px] items-center gap-2 rounded-lg border border-border bg-surface px-3 py-1.5 focus-within:border-gold/60">
            <Search size={14} className="shrink-0 text-muted" />
            <input
              value={query}
              onChange={(e) => filter({ query: e.target.value })}
              onKeyDown={(e) => e.key === 'Enter' && query && list[0] && open(list[0].champion.key)}
              placeholder="Buscar campeão"
              aria-label="Buscar campeão"
              className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-muted"
            />
            {query && (
              <button onClick={() => filter({ query: '' })} aria-label="Limpar busca" className="text-muted hover:text-text">
                <X size={13} />
              </button>
            )}
          </label>
          <Chip active={lane === null} onClick={() => filter({ lane: null })}>
            Todos
          </Chip>
          {LANES.map((l) => (
            <Chip key={l.id} active={lane === l.id} onClick={() => filter({ lane: l.id })}>
              <LaneIcon lane={l.id} />
              {l.label}
            </Chip>
          ))}
          <div className="ml-auto flex items-center gap-1.5 text-[12px] text-muted">
            Ordem:
            {SORTS.map((s) => (
              <button
                key={s.id}
                onClick={() => filter({ sort: s.id })}
                aria-pressed={sort === s.id}
                className={`rounded-lg border px-2.5 py-1 ${sort === s.id ? 'border-gold/60 bg-gold/10 text-gold' : 'border-border hover:text-text'}`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto pr-1">
        {index && Object.keys(index).length === 0 && (
          <div className="mb-3 rounded-lg border border-border bg-surface px-4 py-2.5 text-[12.5px] text-muted">Sem os dados do elo agora: as rotas e os win rates voltam quando a internet voltar.</div>
        )}
        {list.length === 0 ? (
          <div className="py-16 text-center text-[13px] text-muted">
            {!champions.length ? 'Aguardando os dados do patch.' : lane && !index ? 'Carregando as rotas…' : 'Nenhum campeão com esse filtro.'}
          </div>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-2.5">
            {list.map((r) => (
              <ChampionTile key={r.champion.key} {...r} inPool={pool.has(r.champion.key)} onOpen={() => open(r.champion.key)} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function ChampionTile({ champion, lanes, stat, inPool, onOpen }: { champion: ChampionSummary; lanes: ChampionLane[]; stat: ChampionLane | null; inPool: boolean; onOpen: () => void }) {
  return (
    <button onClick={onOpen} className="flex items-center gap-2.5 rounded-lg border border-border bg-surface p-2 text-left transition-colors hover:border-gold/60">
      <ChampionIcon champion={champion} size={44} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-[13px] font-semibold">{champion.name}</span>
          {inPool && <Star size={11} className="shrink-0 fill-gold text-gold" aria-label="Na sua pool" />}
        </div>
        <div className="mt-1 flex items-center gap-1.5 text-muted">
          {lanes.map((l) => (
            <span key={l.lane} title={`${laneLong[l.lane]}: ${Math.round(l.pct)}% dos jogos`} className={l.lane === stat?.lane ? 'text-text' : 'opacity-60'}>
              <LaneIcon lane={l.lane} size={12} />
            </span>
          ))}
        </div>
      </div>
      {stat && (
        <span title={`Win rate no elo de ${laneLong[stat.lane]}`} className={`text-[13px] font-semibold tabular-nums ${stat.wr >= 50 ? 'text-positive' : 'text-negative'}`}>
          {dec(stat.wr)}%
        </span>
      )}
    </button>
  )
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[13px] font-medium transition-colors ${
        active ? 'border-gold bg-gold text-base' : 'border-border bg-surface text-muted hover:text-text'
      }`}
    >
      {children}
    </button>
  )
}
