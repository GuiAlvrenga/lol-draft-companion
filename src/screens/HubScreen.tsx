import { Pencil, Plus } from 'lucide-react'
import { useMemo, useState, type DragEvent } from 'react'
import { championRecords, mergeMatches, type ChampionRecord } from '../../shared/personal'
import { CONDITIONS, LANES, TIERS, type ChampionSummary, type PoolEntry, type Tier } from '../../shared/types'
import { AddChampionModal } from '../components/AddChampionModal'
import { GoalTile, PatchTile, RankTile } from '../components/HubTiles'
import { dec } from '../lib/format'
import { useApp } from '../store/appStore'

const DRAG_TYPE = 'application/x-pool-champion'
const TIER_HINT: Record<Tier, string> = { 1: 'prioridade em ranqueada', 2: 'escolhas seguras', 3: 'counter-picks' }
const tierName = (t: Tier) => TIERS.find((x) => x.id === t)?.hint ?? ''
const laneName = Object.fromEntries(LANES.map((l) => [l.id, l.label]))
const conditionName = Object.fromEntries(CONDITIONS.map((c) => [c.id, c.label]))
const art = (c: ChampionSummary, kind: 'centered' | 'splash' | 'loading') => `dd://cdn/img/champion/${kind}/${c.id}_0.jpg`
const tagsOf = (e: PoolEntry) => [...e.conditions.map((c) => conditionName[c] ?? c), ...e.tags]

/** Página inicial: o main grande, com PDL, meta e patch no canto, e o resto da pool embaixo. */
export function HubScreen() {
  const { data, championsByKey, moveEntry, dataStatus, openChampion } = useApp()
  const [editing, setEditing] = useState<PoolEntry | 'new' | null>(null)
  const [dragging, setDragging] = useState(false)
  const [over, setOver] = useState<Tier | null>(null)

  const matches = useMemo(() => mergeMatches(data?.history ?? [], data?.imported ?? []), [data?.history, data?.imported])
  const records = useMemo(() => championRecords(matches), [matches])
  // O main é o primeiro do Tier 1; sem ninguém no Tier 1, o primeiro da pool.
  const pool = useMemo(() => TIERS.flatMap((t) => (data?.pool ?? []).filter((e) => e.tier === t.id)), [data?.pool])
  const [main, ...rest] = pool

  const drag = (key: string) => ({
    draggable: true,
    onDragStart: (e: DragEvent) => {
      e.dataTransfer.setData(DRAG_TYPE, key)
      e.dataTransfer.effectAllowed = 'move'
      // Mudar a tela no mesmo instante cancela o arrasto no Chromium.
      setTimeout(() => setDragging(true))
    },
    onDragEnd: () => stop(),
  })
  const stop = () => {
    setDragging(false)
    setOver(null)
  }
  const allow = (e: DragEvent) => e.dataTransfer.types.includes(DRAG_TYPE) && e.preventDefault()
  const drop = (e: DragEvent, tier: Tier, before?: string) => {
    e.preventDefault()
    e.stopPropagation()
    stop()
    const key = e.dataTransfer.getData(DRAG_TYPE)
    if (key && key !== before) void moveEntry(key, tier, before)
  }

  const add = (
    <button
      type="button"
      onClick={() => setEditing('new')}
      disabled={!dataStatus?.championCount}
      title={dataStatus?.championCount ? undefined : 'Aguardando os dados do patch'}
      className="flex shrink-0 items-center gap-1.5 rounded-lg bg-gold px-4 py-2 text-[13.5px] font-semibold text-base transition hover:bg-gold-soft disabled:opacity-40"
    >
      <Plus size={15} strokeWidth={2.5} /> Adicionar Campeão
    </button>
  )

  return (
    <div className="h-full overflow-y-auto">
      <section
        {...(main ? drag(main.championKey) : {})}
        onDragOver={allow}
        onDrop={(e) => drop(e, 1, main?.championKey)}
        aria-label={main ? 'Seu main' : undefined}
        className="relative h-[calc(100vh-360px)] max-h-[760px] min-h-[400px]"
      >
        {main && championsByKey[main.championKey] && <Splash key={main.championKey} champ={championsByKey[main.championKey]} />}
        <div className="absolute left-8 top-9 max-w-[44%]">
          {main ? (
            <Main entry={main} champ={championsByKey[main.championKey]} record={records[main.championKey]} onOpen={() => openChampion(main.championKey, null)} onEdit={() => setEditing(main)} />
          ) : (
            <div className="flex flex-col items-start gap-4">
              <h1 className="text-[34px] font-bold leading-tight">Monte a sua champion pool</h1>
              <p className="text-[14px] text-muted">O primeiro campeão do Tier 1 aparece aqui, grande. As recomendações do Draft saem da sua pool.</p>
              {add}
            </div>
          )}
        </div>
        <div className="absolute right-6 top-5 z-10 flex w-[290px] flex-col gap-2">
          <RankTile matches={matches} />
          <GoalTile matches={matches} />
          <PatchTile />
        </div>
        {dragging && <div className="pointer-events-none absolute inset-2 rounded-xl border-2 border-dashed border-gold/50" />}
      </section>

      {main && (
        <section className="relative -mt-10 px-7 pb-6">
          {dragging ? (
            <div className="mb-3 grid grid-cols-3 gap-3">
              {TIERS.map((t) => (
                <div
                  key={t.id}
                  onDragOver={(e) => {
                    allow(e)
                    setOver(t.id)
                  }}
                  onDragLeave={() => setOver(null)}
                  onDrop={(e) => drop(e, t.id)}
                  className={`grid h-[38px] place-items-center rounded-lg border border-dashed text-[13px] ${over === t.id ? 'border-gold bg-gold/15 text-gold' : 'border-gold/40 bg-base/80'}`}
                >
                  <span>Soltar em <b>{t.hint}</b> <span className="text-muted">({TIER_HINT[t.id]})</span></span>
                </div>
              ))}
            </div>
          ) : (
            <div className="mb-3 flex h-[38px] items-center gap-3">
              <h2 className="text-[18px] font-semibold">Resto da pool</h2>
              <span className="min-w-0 flex-1 truncate text-[12.5px] text-muted">{rest.length ? 'arraste para trocar de tier ou para virar o seu main' : ''}</span>
              {add}
            </div>
          )}
          <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3.5">
            {rest.map((e) => (
              <div key={e.championKey} {...drag(e.championKey)} onDragOver={allow} onDrop={(ev) => drop(ev, e.tier, e.championKey)}>
                <PoolCard entry={e} champ={championsByKey[e.championKey]} record={records[e.championKey]} onOpen={() => openChampion(e.championKey, null)} onEdit={() => setEditing(e)} />
              </div>
            ))}
          </div>
        </section>
      )}

      {editing && <AddChampionModal initial={editing === 'new' ? null : editing} defaultLane={null} onClose={() => setEditing(null)} />}
    </div>
  )
}

/** A arte com o campeão no centro: na comum, o rosto de alguns fica embaixo dos quadros da direita. */
function Splash({ champ }: { champ: ChampionSummary }) {
  const [kind, setKind] = useState<'centered' | 'splash' | null>('centered')
  return (
    <div className="absolute inset-0 overflow-hidden">
      {kind && <img src={art(champ, kind)} alt="" draggable={false} onError={() => setKind(kind === 'centered' ? 'splash' : null)} className="h-full w-full object-cover object-[50%_14%]" />}
      <div className="absolute inset-0" style={{ background: 'linear-gradient(90deg,#121417f2 12%,#12141766 32%,transparent 46%),linear-gradient(transparent 72%,#121417)' }} />
    </div>
  )
}

const wrOf = (r?: ChampionRecord) => (r?.games ? Math.round((r.wins / r.games) * 100) : null)

function Dots({ record, size = 8 }: { record?: ChampionRecord; size?: number }) {
  if (!record?.last.length) return null
  return (
    <span className="flex gap-1.5" aria-label={`Últimas ${record.last.length}: ${record.last.map((m) => (m.win ? 'vitória' : 'derrota')).join(', ')}`}>
      {record.last.map((m) => (
        <span key={m.at} title={`${new Date(m.at).toLocaleDateString('pt-BR')}: ${m.win ? 'vitória' : 'derrota'}`} style={{ width: size, height: size }} className={`rounded-full ${m.win ? 'bg-positive' : 'bg-negative'}`} />
      ))}
    </span>
  )
}

interface CardProps {
  entry: PoolEntry
  champ?: ChampionSummary
  record?: ChampionRecord
  onOpen: () => void
  onEdit: () => void
}

function Main({ entry, champ, record, onOpen, onEdit }: CardProps) {
  const ref = useApp((s) => s.poolRef[entry.championKey])
  const wr = wrOf(record)
  const tags = tagsOf(entry)
  return (
    <div className="flex flex-col items-start gap-4">
      <div>
        <div className="text-[13px] font-semibold tracking-[0.09em] text-gold">{entry.tier === 1 ? 'SEU MAIN' : 'SUA POOL'}</div>
        <h1 className="mt-2 text-[52px] font-bold leading-none">{champ?.name ?? `#${entry.championKey}`}</h1>
        <div className="mt-2.5 flex flex-wrap gap-1.5 text-[12px]">
          {entry.lanes.map((l) => <span key={l} className="rounded-md border border-border bg-base/70 px-1.5 py-px text-text/85">{laneName[l]}</span>)}
          {tags.map((t) => <span key={t} className="rounded-md border border-gold/40 bg-base/70 px-1.5 py-px text-gold">{t}</span>)}
        </div>
      </div>
      <div className="flex gap-8">
        <Stat big={wr === null ? '–' : `${wr}%`} small="suas vitórias" cls={wr === null ? 'text-muted' : wr >= 50 ? 'text-positive' : 'text-negative'} />
        <Stat big={String(record?.games ?? 0)} small={record?.games === 1 ? 'jogo' : 'jogos'} />
        <Stat big={ref ? `${dec(ref.wr)}%` : '–'} small="média do elo" title="Win rate do campeão no elo alto (Lolalytics), ajustado à média do elo" />
      </div>
      {record?.last.length ? <div className="flex items-center gap-3 text-[13.5px] text-text/85"><Dots record={record} size={9} /> últimas partidas</div> : null}
      <div className="flex items-center gap-2">
        <button type="button" onClick={onOpen} className="rounded-lg bg-gold px-4 py-2 text-[14px] font-semibold text-base hover:bg-gold-soft">Ver matchups e builds</button>
        <button type="button" onClick={onEdit} aria-label={`Editar ${champ?.name ?? 'campeão'}`} title="Editar na pool" className="grid h-[37px] w-[37px] place-items-center rounded-lg border border-border bg-base/70 text-muted hover:text-gold"><Pencil size={15} /></button>
      </div>
    </div>
  )
}

function Stat({ big, small, cls = '', title }: { big: string; small: string; cls?: string; title?: string }) {
  return (
    <div title={title}>
      <div className={`text-[30px] font-bold leading-tight tabular-nums ${cls}`}>{big}</div>
      <div className="whitespace-nowrap text-[13.5px] text-text/80">{small}</div>
    </div>
  )
}

function PoolCard({ entry, champ, record, onOpen, onEdit }: CardProps) {
  const ref = useApp((s) => s.poolRef[entry.championKey])
  const wr = wrOf(record)
  const tags = tagsOf(entry)
  const name = champ?.name ?? `#${entry.championKey}`
  return (
    <article className="group relative overflow-hidden rounded-xl border border-border bg-surface transition-colors hover:border-gold/50">
      <button type="button" onClick={onOpen} title={`Abrir a página de ${name}`} className="block w-full text-left">
        <span className="relative block h-[176px] overflow-hidden bg-surface-2">
          {champ && <img src={art(champ, 'loading')} alt="" draggable={false} onError={(e) => (e.currentTarget.style.display = 'none')} className="h-full w-full object-cover object-[50%_14%]" />}
          {tags.length > 0 && (
            <span className="absolute inset-x-2 bottom-2 flex flex-wrap gap-1">
              {tags.map((t) => <span key={t} className="rounded-md border border-gold/40 bg-base/85 px-1.5 py-px text-[12px] text-gold">{t}</span>)}
            </span>
          )}
        </span>
        <span className="block px-3.5 pb-3 pt-2.5">
          <span className="flex items-baseline justify-between gap-2">
            <b className="truncate text-[16.5px]">{name}</b>
            <b className={`shrink-0 tabular-nums ${wr === null ? 'text-[13px] text-muted' : `text-[17px] ${wr >= 50 ? 'text-positive' : 'text-negative'}`}`}>{wr === null ? 'sem jogos' : `${wr}%`}</b>
          </span>
          <span className="mt-1 flex items-center justify-between gap-2 text-[13px] text-muted">
            <span className="truncate" title={ref ? `Média do elo: ${dec(ref.wr)}%` : undefined}>{tierName(entry.tier)}{record?.games ? ` · ${record.games} ${record.games === 1 ? 'jogo' : 'jogos'}` : ''}</span>
            <Dots record={record} />
          </span>
        </span>
      </button>
      <button type="button" onClick={onEdit} aria-label={`Editar ${name}`} title="Editar na pool" className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-md bg-base/80 text-muted opacity-0 transition-opacity hover:text-gold focus-visible:opacity-100 group-hover:opacity-100"><Pencil size={13} /></button>
    </article>
  )
}
