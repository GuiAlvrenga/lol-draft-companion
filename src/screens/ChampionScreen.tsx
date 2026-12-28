import { ArrowLeft, Download, Loader2, Star, TrendingDown, TrendingUp } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { APHELIOS_START, APHELIOS_WEAPONS, championGuide, KAISA_DEFAULT_REQ, kaisaOrder } from '../../shared/championGuides'
import { formatMinute, minuteFor, STACK_MINUTES, stackDef, stackTargets } from '../../shared/stackTargets'
import type { ChampionPage, PageAdcRow, PageMatchupRow, StaticData } from '../../shared/types'
import { ItemIcon } from '../components/build'
import { LaneIcon } from '../components/LaneIcon'
import { ChampionIcon } from '../components/ui'
import { deName, laneLong } from '../lib/format'
import { useApp } from '../store/appStore'

type Tab = 'overview' | 'matchups' | 'builds' | 'guide' | 'notes'

const br = (n: number, digits = 1) => n.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: digits })
const pctBr = (n: number | null) => (n === null ? '—' : `${br(n)}%`)

/** Página do campeão (Hub): seus números, matchups, builds, guia e notas. */
export function ChampionScreen() {
  const { champPage, championsByKey, closeChampion, openChampion, data, staticData } = useApp()
  const [page, setPage] = useState<ChampionPage | null>(null)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<Tab>(champPage?.from === 'champions' ? 'matchups' : 'overview')
  const key = champPage?.key ?? ''
  const champ = championsByKey[key]
  const entry = data?.pool.find((e) => e.championKey === key)
  const historyLen = (data?.history.length ?? 0) + (data?.imported.length ?? 0)
  const stacksSig = useMemo(() => [...(data?.history ?? []), ...(data?.imported ?? [])].filter((m) => m.championKey === key && m.stacks != null).length, [data, key])

  useEffect(() => {
    if (!key) return
    let alive = true
    setLoading(true)
    window.companion.champ
      .getPage(key, champPage?.lane ?? null)
      .then((p) => alive && setPage(p))
      .catch(() => alive && setPage(null))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [key, champPage?.lane, historyLen, stacksSig, data?.settings.csTarget, data?.settings.stackTargets])

  if (!champPage) return null
  const guide = championGuide(champ?.id)
  const stack = stackDef(champ?.id)
  const showGuide = Boolean(guide || stack || page?.lane === 'BOTTOM')
  const tabs: { id: Tab; label: string }[] = [
    { id: 'overview', label: 'Visão geral' },
    { id: 'matchups', label: 'Matchups' },
    { id: 'builds', label: 'Builds' },
    ...(showGuide ? [{ id: 'guide' as Tab, label: champ ? `Guia ${deName(champ.name)}` : 'Guia' }] : []),
    { id: 'notes', label: 'Notas' },
  ]

  return (
    <div className="h-full overflow-y-auto p-5">
      <div className="mx-auto max-w-[1180px]">
        <div className="mb-4 flex flex-wrap items-center gap-4">
          <button onClick={closeChampion} className="grid h-9 w-9 place-items-center rounded-lg border border-border bg-surface text-muted hover:text-text" aria-label="Voltar">
            <ArrowLeft size={17} />
          </button>
          <ChampionIcon champion={champ} size={60} className="border-gold/50" />
          <div className="min-w-0">
            <h1 className="text-[22px] font-semibold leading-tight">{champ?.name ?? key}</h1>
            <div className="mt-0.5 text-[12.5px] text-muted">
              {entry ? `Tier ${entry.tier}` : 'Fora da pool'}
              {page?.lane ? ` · ${laneLong[page.lane]}` : ''}
              {page ? ` · ${page.mine.games} ${page.mine.games === 1 ? 'partida sua' : 'partidas suas'} · ${page.mine.wins}V ${page.mine.games - page.mine.wins}D` : ''}
            </div>
          </div>
          {page && page.lanes.length > 1 && (
            <div className="flex gap-1.5">
              {page.lanes.map((l) => (
                <button
                  key={l}
                  onClick={() => openChampion(key, l)}
                  className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12.5px] ${page.lane === l ? 'border-gold/60 bg-gold/10 text-gold' : 'border-border text-muted hover:text-text'}`}
                >
                  <LaneIcon lane={l} />
                  {laneLong[l]}
                </button>
              ))}
            </div>
          )}
          <div className="ml-auto flex gap-1.5">
            {tabs.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`rounded-lg border px-3 py-1.5 text-[12.5px] font-medium ${tab === t.id ? 'border-gold/60 bg-gold/10 text-gold' : 'border-border text-muted hover:text-text'}`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {loading && !page ? (
          <div className="flex items-center gap-2 py-16 text-[13px] text-muted">
            <Loader2 size={16} className="animate-spin" /> Carregando seus números e os dados do elo…
          </div>
        ) : !page ? (
          <div className="py-16 text-[13px] text-muted">Não deu para montar a página agora. Confira se os dados do patch já baixaram.</div>
        ) : (
          <>
            {page.fewGames && (tab === 'overview' || tab === 'builds') && (
              <div className="mb-4 rounded-lg border border-border bg-surface px-4 py-2.5 text-[12.5px] text-muted">
                Poucos jogos seus com {champ?.name ?? 'esse campeão'}
                {page.lane ? ` de ${laneLong[page.lane]}` : ''} ({page.mine.games}). Os dados do elo já aparecem; os seus pontos fortes e erros entram a partir de 5 partidas.
              </div>
            )}
            {tab === 'overview' && <Overview page={page} csTarget={data?.settings.csTarget ?? 7} />}
            {tab === 'matchups' && <Matchups page={page} />}
            {tab === 'builds' && <Builds page={page} sd={staticData} championKey={key} />}
            {tab === 'guide' && <Guide page={page} sd={staticData} championId={champ?.id ?? ''} name={champ?.name ?? ''} />}
            {tab === 'notes' && <Notes championKey={key} name={champ?.name ?? ''} />}
          </>
        )}
      </div>
    </div>
  )
}

function Card({ title, right, children, className = '' }: { title: string; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-border bg-surface p-4 ${className}`}>
      <div className="mb-3 flex items-center gap-2">
        <h3 className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">{title}</h3>
        {right && <div className="ml-auto text-[11.5px] text-muted">{right}</div>}
      </div>
      {children}
    </section>
  )
}

function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: 'good' | 'bad' }) {
  return (
    <div className="rounded-lg border border-border bg-surface-2/60 px-3 py-2.5">
      <div className="text-[11px] text-muted">{label}</div>
      <div className="mt-0.5 text-[20px] font-semibold tabular-nums">{value}</div>
      {sub && <div className={`text-[11px] tabular-nums ${tone === 'good' ? 'text-positive' : tone === 'bad' ? 'text-negative' : 'text-muted'}`}>{sub}</div>}
    </div>
  )
}

function diffSub(mine: number | null, elo: number | null | undefined, unit = '', higherIsBetter = true): { sub?: string; tone?: 'good' | 'bad' } {
  if (mine === null || elo === null || elo === undefined) return { sub: elo != null ? `elo ${br(elo)}${unit}` : undefined }
  const d = Math.round((mine - elo) * 10) / 10
  const good = higherIsBetter ? d > 0 : d < 0
  return { sub: `${d > 0 ? '+' : d < 0 ? '−' : ''}${br(Math.abs(d))}${unit} vs elo (${br(elo)}${unit})`, tone: d === 0 ? undefined : good ? 'good' : 'bad' }
}

function Overview({ page, csTarget }: { page: ChampionPage; csTarget: number }) {
  const { mine, elo } = page
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.15fr_1fr]">
      <div className="space-y-4">
        <Card title="Seus números vs a média no elo">
          <div className="grid grid-cols-3 gap-2.5">
            <Stat label="Win rate" value={pctBr(mine.wr)} {...diffSub(mine.wr, elo?.wr, '%')} />
            <Stat label="KDA" value={mine.kda === null ? '—' : br(mine.kda)} {...diffSub(mine.kda, elo?.kda)} />
            <Stat label="CS/min" value={mine.csPerMin === null ? '—' : br(mine.csPerMin)} {...diffSub(mine.csPerMin, elo?.csPerMin)} />
            <Stat
              label="Ouro aos 10 vs oponente"
              value={mine.goldDiff10 === null ? '—' : `${mine.goldDiff10 > 0 ? '+' : mine.goldDiff10 < 0 ? '−' : ''}${br(Math.abs(Math.round(mine.goldDiff10)), 0)}`}
              sub="ouro em itens"
              tone={mine.goldDiff10 === null ? undefined : mine.goldDiff10 >= 0 ? 'good' : 'bad'}
            />
            <Stat label="Mortes até 10 min" value={mine.deaths10 === null ? '—' : br(mine.deaths10)} sub={mine.deaths !== null ? `${br(mine.deaths)} por partida` : undefined} />
            <Stat
              label="CS aos 10"
              value={mine.cs10 === null ? '—' : br(Math.round(mine.cs10), 0)}
              sub={`meta ${csTarget * 10}`}
              tone={mine.cs10 === null ? undefined : mine.cs10 >= csTarget * 10 ? 'good' : 'bad'}
            />
          </div>
          <p className="mt-2.5 text-[11px] text-muted">
            Ouro, mortes e CS aos 10 só existem nas partidas que o app acompanhou ao vivo. Elo: {elo ? `${br(elo.games, 0)} partidas no Lolalytics` : 'sem dados agora'}.
          </p>
        </Card>
        <Card title="Evolução" right={page.evolution.length ? `últimas ${page.evolution.length} partidas` : undefined}>
          {page.evolution.length < 3 ? (
            <div className="py-4 text-[12.5px] text-muted">Aparece a partir de 3 partidas.</div>
          ) : (
            <div className="space-y-3">
              <LineChart label="WR (média das últimas 10)" points={page.evolution.map((e) => e.wrRolling)} min={0} max={100} reference={{ value: 50, label: '50%' }} unit="%" />
              <LineChart
                label="CS/min por partida"
                points={page.evolution.map((e) => e.csPerMin)}
                min={Math.max(0, Math.min(csTarget, ...page.evolution.map((e) => e.csPerMin ?? csTarget)) - 1)}
                max={Math.max(csTarget, ...page.evolution.map((e) => e.csPerMin ?? 0)) + 0.5}
                reference={{ value: csTarget, label: `meta ${br(csTarget)}` }}
              />
            </div>
          )}
        </Card>
        <Card title="Por duração da partida">
          <div className="space-y-2">
            {page.durations.map((d) => {
              const wr = d.games ? (d.wins / d.games) * 100 : null
              return (
                <div key={d.label} className="grid grid-cols-[90px_1fr_110px] items-center gap-3 text-[12.5px]">
                  <span className="text-muted">{d.label}</span>
                  <div className="relative h-2.5 rounded-full bg-surface-2">
                    {wr !== null && <div className={`absolute inset-y-0 left-0 rounded-full ${wr >= 50 ? 'bg-positive/80' : 'bg-negative/80'}`} style={{ width: `${Math.max(4, wr)}%` }} />}
                    {d.eloWr !== null && <div title={`Elo: ${br(d.eloWr)}%`} className="absolute -top-1 h-[18px] w-0.5 rounded bg-text/70" style={{ left: `${d.eloWr}%` }} />}
                  </div>
                  <span className="text-right tabular-nums">
                    {wr === null ? '—' : `${Math.round(wr)}%`} <span className="text-muted">· {d.games} jogos</span>
                  </span>
                </div>
              )
            })}
          </div>
          <p className="mt-2.5 text-[11.5px] text-muted">Barra: o seu WR. Traço branco: o WR do campeão no elo nessa duração.</p>
          {page.durationTip && <p className="mt-1.5 text-[12.5px] text-gold">{page.durationTip}</p>}
        </Card>
      </div>
      <div className="space-y-4">
        <Card title="O que você erra">
          <InsightList items={page.weaknesses} empty={page.fewGames ? 'Aparece a partir de 5 partidas.' : 'Nada que fique abaixo da média. Boa!'} />
        </Card>
        <Card title="Pontos fortes">
          <InsightList items={page.strengths} empty={page.fewGames ? 'Aparece a partir de 5 partidas.' : 'Ainda nada acima da média do elo.'} />
        </Card>
        <BanCard page={page} />
      </div>
    </div>
  )
}

function InsightList({ items, empty }: { items: ChampionPage['weaknesses']; empty: string }) {
  if (!items.length) return <div className="text-[12.5px] text-muted">{empty}</div>
  return (
    <ul className="space-y-2">
      {items.map((it) => (
        <li key={it.text} className="flex gap-2 text-[13px] leading-snug">
          {it.tone === 'bad' ? <TrendingDown size={15} className="mt-0.5 shrink-0 text-negative" /> : <TrendingUp size={15} className="mt-0.5 shrink-0 text-positive" />}
          <span>{it.text}</span>
        </li>
      ))}
    </ul>
  )
}

/** Linha simples (uma série, um eixo) com linha de referência e dica ao passar o mouse. */
function LineChart({ label, points, min, max, reference, unit = '' }: { label: string; points: (number | null)[]; min: number; max: number; reference?: { value: number; label: string }; unit?: string }) {
  const [hover, setHover] = useState<number | null>(null)
  const W = 520
  const H = 86
  const pad = { l: 34, r: 8, t: 8, b: 14 }
  const x = (i: number) => pad.l + (points.length <= 1 ? 0 : (i * (W - pad.l - pad.r)) / (points.length - 1))
  const y = (v: number) => pad.t + (1 - (v - min) / Math.max(0.0001, max - min)) * (H - pad.t - pad.b)
  const valid = points.map((v, i) => (v === null ? null : ([x(i), y(v)] as const))).filter((p): p is readonly [number, number] => p !== null)
  const d = valid.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')
  const last = points[points.length - 1]
  return (
    <div>
      <div className="mb-1 flex justify-between text-[11.5px]">
        <span className="text-muted">{label}</span>
        <span className="tabular-nums">{hover !== null && points[hover] !== null ? `partida ${hover + 1}: ${br(points[hover]!)}${unit}` : last !== null ? `agora ${br(last)}${unit}` : ''}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" onMouseLeave={() => setHover(null)}>
        <text x={pad.l - 6} y={y(max) + 4} textAnchor="end" className="fill-muted text-[9px]">{br(max, 0)}{unit}</text>
        <text x={pad.l - 6} y={y(min) + 2} textAnchor="end" className="fill-muted text-[9px]">{br(min, 0)}{unit}</text>
        <line x1={pad.l} x2={W - pad.r} y1={y(min)} y2={y(min)} stroke="#262a32" />
        {reference && (
          <>
            <line x1={pad.l} x2={W - pad.r} y1={y(reference.value)} y2={y(reference.value)} stroke="#9ca3af" strokeDasharray="3 4" strokeOpacity={0.6} />
            <text x={W - pad.r} y={y(reference.value) - 3} textAnchor="end" className="fill-muted text-[9px]">{reference.label}</text>
          </>
        )}
        <path d={d} fill="none" stroke="#d4af37" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {hover !== null && points[hover] !== null && <circle cx={x(hover)} cy={y(points[hover]!)} r={4} fill="#d4af37" stroke="#1a1d22" strokeWidth={2} />}
        {points.map((_, i) => (
          <rect key={i} x={x(i) - (W - pad.l) / points.length / 2} y={0} width={(W - pad.l) / points.length} height={H} fill="transparent" onMouseEnter={() => setHover(i)} />
        ))}
      </svg>
    </div>
  )
}

function MatchupRows({ rows, empty, mineLabel = true }: { rows: PageMatchupRow[]; empty: string; mineLabel?: boolean }) {
  const champs = useApp((s) => s.championsByKey)
  if (!rows.length) return <div className="text-[12.5px] text-muted">{empty}</div>
  return (
    <div className="space-y-1.5">
      {rows.map((r) => (
        <div key={r.championKey} className="flex items-center gap-2.5 rounded-lg bg-surface-2/50 px-2 py-1.5 text-[12.5px]">
          <ChampionIcon champion={champs[r.championKey]} size={28} />
          <span className="min-w-0 flex-1 truncate font-medium">{champs[r.championKey]?.name ?? r.championKey}</span>
          {mineLabel && <span className="w-[62px] text-right tabular-nums text-muted">{r.myGames ? `${r.myWins}V ${r.myGames - r.myWins}D` : '—'}</span>}
          <span className={`w-[52px] text-right font-semibold tabular-nums ${r.wr === null ? 'text-muted' : r.wr >= 50 ? 'text-positive' : 'text-negative'}`}>{pctBr(r.wr)}</span>
          <span className="w-[58px] text-right tabular-nums text-muted">{br(r.n, 0)}</span>
        </div>
      ))}
    </div>
  )
}

function BanCard({ page }: { page: ChampionPage }) {
  const champs = useApp((s) => s.championsByKey)
  return (
    <Card title="Bans sugeridos">
      {page.bans.length ? (
        <div className="flex gap-3">
          {page.bans.map((b) => (
            <div key={b.championKey} className="flex flex-col items-center gap-1 text-[12px]">
              <ChampionIcon champion={champs[b.championKey]} size={44} className="border-negative/50" />
              <span className="font-medium">{champs[b.championKey]?.name}</span>
              <span className="tabular-nums text-negative">{pctBr(b.wr)}</span>
              {b.myGames > 0 && <span className="tabular-nums text-muted">você {b.myWins}V {b.myGames - b.myWins}D</span>}
            </div>
          ))}
        </div>
      ) : (
        <div className="text-[12.5px] text-muted">Sem dados do elo para essa rota agora.</div>
      )}
      <p className="mt-2.5 text-[11px] text-muted">Junta o quanto a matchup é ruim no elo, o quanto o campeão aparece e o seu histórico contra ele.</p>
    </Card>
  )
}

function Matchups({ page }: { page: ChampionPage }) {
  const header = <span>você · WR no elo · jogos</span>
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Card title={`Matchups ruins${page.counters.length ? ` (${page.counters.length} piores)` : ''}`} right={header}>
        <MatchupRows rows={page.counters} empty="Sem dados do elo para essa rota agora." />
      </Card>
      <Card title={`Matchups boas${page.strongAgainst.length ? ` (${page.strongAgainst.length} melhores)` : ''}`} right={header}>
        <MatchupRows rows={page.strongAgainst} empty="Sem dados do elo para essa rota agora." />
      </Card>
      <AdcMatchups page={page} />
      <Card title={page.synergy ? `Sinergia com ${page.synergy.lane === 'UTILITY' ? 'suportes' : page.synergy.lane === 'BOTTOM' ? 'ADCs' : laneLong[page.synergy.lane]}` : 'Sinergias'} right={header}>
        <MatchupRows rows={page.synergy?.rows ?? []} empty="Sem dados de sinergia para essa rota." />
      </Card>
      <BanCard page={page} />
    </div>
  )
}

type AdcSort = 'common' | 'worst' | 'best'
const ADC_SORTS: { id: AdcSort; label: string }[] = [
  { id: 'common', label: 'Mais comuns' },
  { id: 'worst', label: 'Piores' },
  { id: 'best', label: 'Melhores' },
]

function sortAdcs(rows: PageAdcRow[], sort: AdcSort): PageAdcRow[] {
  if (sort === 'common') return rows
  // Sem número vai para o fim nas duas ordens.
  return [...rows].sort((a, b) => (a.wr === null || b.wr === null ? Number(a.wr === null) - Number(b.wr === null) : sort === 'worst' ? a.wr - b.wr : b.wr - a.wr))
}

/** Todas as matchups contra ADC; magos e outros que aparecem no bot ficam atrás de um botão. */
function AdcMatchups({ page }: { page: ChampionPage }) {
  const name = useApp((s) => s.championsByKey[page.championKey]?.name ?? '')
  const [sort, setSort] = useState<AdcSort>('common')
  const [others, setOthers] = useState(false)
  const adcs = sortAdcs(page.enemyAdcs.filter((e) => e.adc), sort)
  const rest = sortAdcs(page.enemyAdcs.filter((e) => !e.adc), sort)
  if (!page.enemyAdcs.length) return null
  return (
    <Card title={`Contra todos os ADCs (${adcs.length})`} className="lg:col-span-2" right={page.myRange ? `alcance ${deName(name)}: ${page.myRange}` : undefined}>
      <div className="mb-3 flex gap-1.5">
        {ADC_SORTS.map((s) => (
          <button
            key={s.id}
            onClick={() => setSort(s.id)}
            aria-pressed={sort === s.id}
            className={`rounded-lg border px-2.5 py-1 text-[12px] ${sort === s.id ? 'border-gold/60 bg-gold/10 text-gold' : 'border-border text-muted hover:text-text'}`}
          >
            {s.label}
          </button>
        ))}
      </div>
      <AdcGrid rows={adcs} />
      {rest.length > 0 && (
        <>
          <button onClick={() => setOthers(!others)} aria-expanded={others} className="mt-3 text-[12.5px] text-gold hover:brightness-125">
            {others ? 'Esconder magos e outros no bot' : `Ver também magos e outros no bot (${rest.length})`}
          </button>
          {others && (
            <div className="mt-3">
              <AdcGrid rows={rest} />
            </div>
          )}
        </>
      )}
    </Card>
  )
}

function AdcGrid({ rows }: { rows: PageAdcRow[] }) {
  const champs = useApp((s) => s.championsByKey)
  return (
    <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
      {rows.map((e) => (
        <div key={e.championKey} className="flex gap-2.5 rounded-lg bg-surface-2/50 p-2.5">
          <ChampionIcon champion={champs[e.championKey]} size={36} />
          <div className="min-w-0 flex-1 text-[12.5px] leading-snug">
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-semibold">{champs[e.championKey]?.name}</span>
              {e.range !== null && (
                <span className={`tabular-nums ${(e.rangeDiff ?? 0) > 0 ? 'text-negative' : (e.rangeDiff ?? 0) < 0 ? 'text-positive' : 'text-muted'}`}>
                  alcance {e.range}
                  {e.rangeDiff ? ` (${e.rangeDiff > 0 ? '+' : '−'}${Math.abs(e.rangeDiff)})` : ''}
                </span>
              )}
              {e.myGames > 0 && <span className="tabular-nums text-muted">você {e.myWins}V {e.myGames - e.myWins}D</span>}
            </div>
            <div className="mt-0.5 text-muted">{e.tip}</div>
          </div>
          <div className="shrink-0 text-right tabular-nums">
            <div className={`text-[15px] font-semibold ${e.wr === null || e.fewGames ? 'text-muted' : e.wr >= 50 ? 'text-positive' : 'text-negative'}`}>{pctBr(e.wr)}</div>
            <div className="text-[11px] text-muted">{e.n ? `${br(e.n, 0)} jogos` : 'sem dados'}</div>
          </div>
        </div>
      ))}
    </div>
  )
}

function Builds({ page, sd, championKey }: { page: ChampionPage; sd: StaticData | null; championKey: string }) {
  const fav = useApp((s) => s.data?.favorites[championKey] ?? null)
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const importFav = async () => {
    setBusy(true)
    const r = await window.companion.champ.importFavorite(championKey).catch((e: Error) => ({ ok: false, message: e.message }))
    setMsg(r.message)
    setBusy(false)
  }
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Card title="Sua build vs a que mais ganha" className="lg:col-span-2">
        {page.builds.length ? (
          <div className="space-y-2">
            {page.builds.map((b) => (
              <div key={b.label + b.items.join()} className="flex items-center gap-3 rounded-lg bg-surface-2/50 px-3 py-2">
                <div className="flex gap-1.5">
                  {b.items.map((id) => (
                    <ItemIcon key={id} id={id} sd={sd} size={34} />
                  ))}
                </div>
                <span className={`text-[13px] font-medium ${b.source === 'mine' ? 'text-gold' : ''}`}>{b.label}</span>
                <span className={`ml-auto text-[14px] font-semibold tabular-nums ${b.wr === null ? '' : b.wr >= 50 ? 'text-positive' : 'text-negative'}`}>{pctBr(b.wr)}</span>
                <span className="w-[110px] text-right text-[12px] tabular-nums text-muted">
                  {b.source === 'mine' ? `${b.games} jogos seus` : `${br(b.games, 0)} no elo`}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-[12.5px] text-muted">Sem builds ainda.</div>
        )}
        <p className="mt-2.5 text-[11px] text-muted">As suas builds saem dos itens no fim das partidas (a partir de 2 jogos com a mesma combinação).</p>
      </Card>

      <Card title="Power spikes (elo)">
        {page.spikes ? (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              {page.spikes.durations.map((d) => (
                <div key={d.label} className="rounded-lg bg-surface-2/60 px-2.5 py-2 text-center">
                  <div className="text-[11px] text-muted">{d.label}</div>
                  <div className={`text-[16px] font-semibold tabular-nums ${d.wr === null ? '' : d.wr >= 50 ? 'text-positive' : 'text-negative'}`}>{pctBr(d.wr)}</div>
                </div>
              ))}
            </div>
            <div className="space-y-1.5">
              {page.spikes.slots.map((s) => (
                <div key={s.slot} className="flex items-center gap-2.5 text-[12.5px]">
                  <span className="w-12 text-muted">{s.slot}º item</span>
                  <ItemIcon id={s.id} sd={sd} size={26} />
                  <span className="flex-1 truncate">{sd?.items[String(s.id)]?.name}</span>
                  <span className="tabular-nums text-muted">{br(s.pr)}% escolhem</span>
                  <span className={`w-14 text-right font-semibold tabular-nums ${s.wr >= 50 ? 'text-positive' : 'text-negative'}`}>{pctBr(s.wr)}</span>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-muted">WR do campeão no elo por duração da partida e com o item mais comum em cada posição.</p>
          </div>
        ) : (
          <div className="text-[12.5px] text-muted">Sem dados do elo agora.</div>
        )}
      </Card>

      <Card title="Compras com o seu ouro">
        {page.shopping.length ? (
          <div className="space-y-1.5">
            {page.shopping.map((s) => (
              <div key={s.itemId} className="flex items-center gap-2.5 text-[12.5px]">
                <span className="w-12 text-right font-semibold tabular-nums text-gold">{br(s.gold, 0)}</span>
                <ItemIcon id={s.itemId} sd={sd} size={26} />
                <span className="flex-1 truncate">{sd?.items[String(s.itemId)]?.name}</span>
                {s.forItem && <span className="truncate text-muted">para {sd?.items[String(s.forItem)]?.name}</span>}
              </div>
            ))}
            <p className="pt-1 text-[11px] text-muted">Peças dos 2 primeiros itens da build mais jogada, da mais cara para a mais barata: volte para a base com o valor de uma delas. Na partida, a lista de compras do overlay faz a conta com o seu ouro.</p>
          </div>
        ) : (
          <div className="text-[12.5px] text-muted">Sem build do elo agora.</div>
        )}
      </Card>

      <Card title="Sua build favorita" className="lg:col-span-2">
        {fav ? (
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex gap-1.5">
              {[...(fav.build.startItems ?? []).slice(0, 2), ...(fav.build.coreItems ?? [])].map((id, i) => (
                <ItemIcon key={`${id}-${i}`} id={id} sd={sd} size={32} />
              ))}
            </div>
            <span className="flex items-center gap-1.5 text-[13px]">
              <Star size={14} className="fill-gold text-gold" /> {fav.label}
            </span>
            <button onClick={importFav} disabled={busy} className="ml-auto flex items-center gap-1.5 rounded-lg bg-gold px-3.5 py-2 text-[12.5px] font-semibold text-base hover:bg-gold-soft disabled:opacity-50">
              <Download size={14} /> Importar runas e itens
            </button>
            {msg && <div className="w-full text-[12px] text-muted">{msg}</div>}
          </div>
        ) : (
          <div className="text-[12.5px] text-muted">Nenhuma favorita ainda. No Draft, clique na estrela de uma build para salvar.</div>
        )}
      </Card>
    </div>
  )
}

function Guide({ page, sd, championId, name }: { page: ChampionPage; sd: StaticData | null; championId: string; name: string }) {
  const guide = championGuide(championId)
  const stack = stackDef(championId)
  const commonAdcs = page.enemyAdcs.filter((e) => e.adc && e.range !== null).slice(0, 6)
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {championId === 'Kaisa' && <KaisaGuide sd={sd} />}
      {championId === 'Aphelios' && <ApheliosGuide />}
      {guide && championId !== 'Kaisa' && championId !== 'Aphelios' && (
        <Card title={guide.title}>
          <GuideLines lines={guide.lines} />
        </Card>
      )}
      {stack && <StackGuide page={page} championId={championId} />}
      {page.myRange !== null && page.lane === 'BOTTOM' && commonAdcs.length > 0 && (
        <Card title="Alcance vs os ADCs mais comuns">
          <div className="space-y-1.5 text-[12.5px]">
            <RangeRow label={name} range={page.myRange} diff={null} mine />
            {commonAdcs.map((e) => (
              <RangeRow key={e.championKey} keyId={e.championKey} range={e.range!} diff={e.rangeDiff} />
            ))}
          </div>
          <p className="mt-2 text-[11px] text-muted">Alcance de ataque básico (Data Dragon). Vermelho: ele alcança mais que você.</p>
        </Card>
      )}
    </div>
  )
}

function RangeRow({ keyId, label, range, diff, mine }: { keyId?: string; label?: string; range: number; diff: number | null; mine?: boolean }) {
  const champs = useApp((s) => s.championsByKey)
  const max = 700
  return (
    <div className="grid grid-cols-[110px_1fr_70px] items-center gap-2.5">
      <span className={`truncate ${mine ? 'font-semibold text-gold' : ''}`}>{label ?? champs[keyId!]?.name}</span>
      <div className="h-2 rounded-full bg-surface-2">
        <div className={`h-full rounded-full ${mine ? 'bg-gold' : diff! > 0 ? 'bg-negative/80' : 'bg-muted/60'}`} style={{ width: `${(range / max) * 100}%` }} />
      </div>
      <span className="text-right tabular-nums">
        {range}
        {diff ? <span className={diff > 0 ? 'text-negative' : 'text-positive'}> {diff > 0 ? '+' : '−'}{Math.abs(diff)}</span> : null}
      </span>
    </div>
  )
}

function GuideLines({ lines }: { lines: string[] }) {
  return (
    <ul className="space-y-2 text-[13px] leading-snug">
      {lines.map((l) => (
        <li key={l} className="flex gap-2">
          <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
          <span>{l}</span>
        </li>
      ))}
    </ul>
  )
}

/** Itens que dão o atributo, do mais barato ao que fecha sozinho uma evolução do zero. */
function statItems(sd: StaticData | null, stat: 'ad' | 'ap' | 'as'): { id: number; gives: number; gold: number }[] {
  if (!sd) return []
  const list = Object.entries(sd.items)
    .filter(([, it]) => it.sr !== false && it.gold > 0 && it.gold <= 1300 && (it.stats?.[stat] ?? 0) > 0 && !it.tags.includes('Consumable'))
    .map(([id, it]) => ({ id: Number(id), gives: it.stats![stat]!, gold: it.gold }))
  return [...new Map(list.map((x) => [`${x.gives}_${x.gold}`, x])).values()].sort((a, b) => a.gold - b.gold).slice(0, 4)
}

function KaisaGuide({ sd }: { sd: StaticData | null }) {
  const guide = championGuide('Kaisa')!
  const rows: { skill: 'Q' | 'W' | 'E'; label: string; stat: 'ad' | 'ap' | 'as'; unit: string }[] = [
    { skill: 'Q', label: 'AD adicional', stat: 'ad', unit: '' },
    { skill: 'W', label: 'Poder de Habilidade', stat: 'ap', unit: '' },
    { skill: 'E', label: 'Vel. de Ataque adicional', stat: 'as', unit: '%' },
  ]
  return (
    <>
      <Card title="Kai'Sa: evolução">
        <div className="space-y-2.5">
          {rows.map((r) => (
            <div key={r.skill} className="rounded-lg bg-surface-2/50 px-3 py-2">
              <div className="flex items-baseline gap-2 text-[13px]">
                <span className="font-bold text-gold">{r.skill}</span>
                <span>
                  {KAISA_DEFAULT_REQ[r.skill]}
                  {r.unit} de {r.label}
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] text-muted">
                {statItems(sd, r.stat).map((it) => (
                  <span key={it.id} className="flex items-center gap-1">
                    <ItemIcon id={it.id} sd={sd} size={20} /> +{it.gives}
                    {r.unit} · {br(it.gold, 0)}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
        <p className="mt-2.5 text-[11px] text-muted">Na partida, o overlay mostra quanto falta e qual dessas peças fecha cada evolução. Os requisitos são lidos do Data Dragon a cada patch.</p>
      </Card>
      <Card title="Qual evolução fechar primeiro">
        <div className="space-y-2 text-[13px]">
          <div className="flex items-center justify-between rounded-lg bg-surface-2/50 px-3 py-2">
            <span>Build de AD (Mata-Cráquens)</span>
            <span className="font-semibold text-gold">{kaisaOrder('AD').join(' → ')}</span>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-surface-2/50 px-3 py-2">
            <span>Build de AP (Nashor)</span>
            <span className="font-semibold text-gold">{kaisaOrder('AP').join(' → ')}</span>
          </div>
        </div>
        <div className="mt-3">
          <GuideLines lines={guide.lines} />
        </div>
      </Card>
    </>
  )
}

function ApheliosGuide() {
  const g = championGuide('Aphelios')!
  return (
    <>
      <Card title="Aphelios: a fila das armas">
        <div className="space-y-1.5">
          {APHELIOS_WEAPONS.map((w, i) => (
            <div key={w.id} className="flex gap-2.5 rounded-lg bg-surface-2/50 px-3 py-2 text-[12.5px]">
              <span className="w-[86px] shrink-0 font-semibold text-gold">{w.name}</span>
              <span className="text-muted">{w.role}</span>
              {i === 0 && <span className="ml-auto shrink-0 text-[11px] text-gold">começa na mão</span>}
              {w.id === APHELIOS_START.off && <span className="ml-auto shrink-0 text-[11px] text-muted">reserva</span>}
            </div>
          ))}
        </div>
        <div className="mt-3">
          <GuideLines lines={g.lines} />
        </div>
      </Card>
      <Card title="Combinações">
        <div className="space-y-2">
          {g.combos!.map((c) => (
            <div key={c.label} className="rounded-lg bg-surface-2/50 px-3 py-2 text-[12.5px]">
              <div className={`font-semibold ${c.label === 'Evite' ? 'text-negative' : 'text-gold'}`}>{c.label}</div>
              <div className="mt-0.5">{c.text}</div>
            </div>
          ))}
        </div>
        <p className="mt-2.5 text-[11px] text-muted">Se o jogo informar a arma na mão, o overlay mostra qual é; se não, este guia aparece no carregamento.</p>
      </Card>
    </>
  )
}

function StackGuide({ page, championId }: { page: ChampionPage; championId: string }) {
  const def = stackDef(championId)!
  const overrides = useApp((s) => s.data?.settings.stackTargets)
  const t = stackTargets(def, overrides)
  const custom = Boolean(overrides?.[def.id])
  const openSettings = useApp((s) => s.openSettings)
  return (
    <Card
      title={`Metas de ${def.unit}`}
      className="lg:col-span-2"
      right={
        <button type="button" onClick={() => openSettings('goals')} className="text-gold hover:brightness-125">
          {custom ? 'com os seus ajustes • editar' : 'ajustar nas Configurações'}
        </button>
      }
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_1fr]">
        <div>
          <div className="grid grid-cols-4 gap-2">
            {STACK_MINUTES.map((m, i) => (
              <div key={m} className="rounded-lg bg-surface-2/60 px-2 py-2 text-center">
                <div className="text-[11px] text-muted">{m} min</div>
                <div className="text-[18px] font-semibold tabular-nums">~{t[i]}</div>
              </div>
            ))}
          </div>
          {def.milestones.length > 0 && (
            <div className="mt-3 space-y-1.5 text-[12.5px]">
              {def.milestones.map((m) => (
                <div key={m.value} className="flex items-center gap-2">
                  <span className="w-10 text-right font-semibold tabular-nums text-gold">{m.value}</span>
                  <span className="flex-1">{m.label}</span>
                  <span className="tabular-nums text-muted">na meta: ~{formatMinute(minuteFor(t, m.value))}</span>
                </div>
              ))}
            </div>
          )}
          <p className="mt-3 text-[12px] text-muted">{def.howTo}</p>
          <p className="mt-1 text-[11px] text-muted">{def.source} O jogo não informa os seus {def.unit} para apps de fora: o overlay mostra a meta do minuto e você compara com o seu buff.</p>
        </div>
        <div>
          <div className="mb-2 text-[12px] font-medium text-muted">Suas partidas (você digita depois da partida, no Histórico)</div>
          {page.stackHistory.length ? (
            <div className="space-y-1.5">
              {page.stackHistory.slice(-8).map((h) => {
                const ratio = h.target ? h.stacks / h.target : null
                return (
                  <div key={h.at} className="flex items-center gap-2.5 rounded-lg bg-surface-2/50 px-3 py-1.5 text-[12.5px]">
                    <span className="w-16 tabular-nums text-muted">{new Date(h.at).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</span>
                    <span className="flex-1 tabular-nums">
                      {h.stacks} aos {formatMinute(h.minutes)}
                    </span>
                    <span className="tabular-nums text-muted">meta ~{h.target ?? '—'}</span>
                    {ratio !== null && <span className={`w-12 text-right font-semibold tabular-nums ${ratio >= 1 ? 'text-positive' : 'text-negative'}`}>{Math.round(ratio * 100)}%</span>}
                  </div>
                )
              })}
              <StackPace page={page} t={t} milestones={def.milestones} />
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-border px-3 py-4 text-[12.5px] text-muted">
              Nenhuma ainda. Depois de uma partida, digite quantos {def.unit} você tinha no resumo do Histórico.
            </div>
          )}
        </div>
      </div>
    </Card>
  )
}

/** "Você chega ao 225 em ~31 min; a meta é 29" pelo seu ritmo médio. */
function StackPace({ page, t, milestones }: { page: ChampionPage; t: number[]; milestones: { value: number }[] }) {
  const h = page.stackHistory.filter((x) => x.minutes >= 10)
  if (h.length < 2) return null
  const perMin = h.reduce((a, x) => a + x.stacks / x.minutes, 0) / h.length
  const goal = milestones[milestones.length - 1]?.value ?? Math.round(t[2])
  const yours = goal / perMin
  const target = minuteFor(t, goal)
  return (
    <p className="pt-1 text-[12.5px]">
      No seu ritmo médio ({br(perMin)} por min), você chega a <b>{goal}</b> em ~{formatMinute(yours)}; a meta é ~{formatMinute(target)}.
    </p>
  )
}

function Notes({ championKey, name }: { championKey: string; name: string }) {
  const data = useApp((s) => s.data)
  const champs = useApp((s) => s.championsByKey)
  const setNote = useApp((s) => s.setNote)
  const saved = data?.championNotes?.[championKey] ?? ''
  const [text, setText] = useState(saved)
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle')
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => setText(saved), [championKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const onChange = (v: string) => {
    setText(v)
    setState('saving')
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      void window.companion.store.setChampionNote(championKey, v).then(() => setState('saved'))
    }, 600)
  }
  const matchupNotes = Object.entries(data?.matchupNotes ?? {}).filter(([k]) => k.startsWith(`${championKey}:`))

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Card title={`Notas ${deName(name)}`} right={state === 'saving' ? 'salvando…' : state === 'saved' ? 'salvo' : undefined}>
        <textarea
          value={text}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Dicas gerais do campeão: combos, quando fechar cada item, como jogar a lane…"
          className="h-64 w-full resize-none rounded-lg border border-border bg-surface-2/60 p-3 text-[13px] leading-relaxed outline-none focus:border-gold/50"
        />
      </Card>
      <Card title="Notas de matchup">
        {matchupNotes.length ? (
          <div className="space-y-2">
            {matchupNotes.map(([k, v]) => {
              const enemy = k.split(':')[1]
              return (
                <div key={k} className="rounded-lg bg-surface-2/50 p-2.5">
                  <div className="mb-1 flex items-center gap-2 text-[12.5px] font-medium">
                    <ChampionIcon champion={champs[enemy]} size={22} /> vs {champs[enemy]?.name ?? enemy}
                  </div>
                  <textarea
                    defaultValue={v}
                    onBlur={(e) => e.target.value !== v && void setNote(k, e.target.value)}
                    className="h-16 w-full resize-none rounded border border-border bg-surface p-2 text-[12.5px] outline-none focus:border-gold/50"
                  />
                </div>
              )
            })}
          </div>
        ) : (
          <div className="text-[12.5px] text-muted">Nenhuma ainda. As notas que você escreve no Draft ou no overlay aparecem aqui.</div>
        )}
      </Card>
    </div>
  )
}

