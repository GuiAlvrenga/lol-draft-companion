import { Check, Download, GitCompare, Loader2, Shield, Star } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { buildReason, compAnswer, evidenceScope, FEW_GAMES, hasItemOrder, isPlayerBuild, itemName } from '../../shared/buildReasons'
import type { ImportResult, ItemStep, OtpPlayer, RunePage, StaticData } from '../../shared/types'
import { orderSpells } from '../../shared/types'
import { useApp } from '../store/appStore'
import { Photo, REGION, RuneChoices, KIND, type Ctx } from './BuildPanel'
import { AbilityIcon, ItemIcon, itemRole, RuneIcon, ShardIcon, SpellIcon, tierPt } from './build'
import { StylePicker } from './StylePicker'
import { ChampionIcon } from './ui'

const nf = (n: number) => n.toLocaleString('pt-BR')
const d1 = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
const plural = (n: number, one: string, many: string) => `${nf(n)} ${n === 1 ? one : many}`
const FLASH = 4

export type DeskTab = 'build' | 'skills' | 'monos' | 'teams' | 'note'

interface DeskProps {
  enemyName: string | null
  pool: boolean
  onPool: () => void
  tab: DeskTab
  onTab: (t: DeskTab) => void
  teams: React.ReactNode
  /** Seu histórico contra o oponente e a sua nota. */
  note: React.ReactNode
  children?: React.ReactNode
}

/** Draft travado: a lista de builds na esquerda e a build aberta, inteira, ao lado. */
export function BuildDesk(props: DeskProps) {
  const id = useApp((s) => (s.builds ? `${s.builds.championKey}:${s.builds.opponentKey ?? ''}` : 'none'))
  return <Desk key={id} {...props} />
}

function Desk({ enemyName, pool, onPool, teams, note, tab, onTab, children }: DeskProps) {
  const builds = useApp((s) => s.builds)
  const selected = useApp((s) => s.selectedPlayer)
  const selectPlayer = useApp((s) => s.selectPlayer)
  const sd = useApp((s) => s.staticData)
  const champs = useApp((s) => s.championsByKey)
  const history = useApp((s) => s.data?.history ?? [])
  const connected = useApp((s) => s.lcu?.connected ?? false)
  const openChampion = useApp((s) => s.openChampion)
  /** Build que você abriu para ver. Sem clicar em nada, é a escolhida. */
  const [view, setView] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ id: string; r: ImportResult } | null>(null)
  const scroller = useRef<HTMLElement>(null)

  const list = builds?.players ?? []
  const viewed = list.findIndex((p) => p.id === view)
  const index = viewed >= 0 ? viewed : Math.min(selected, Math.max(0, list.length - 1))
  const p = list[index]
  const champ = builds ? champs[builds.championKey] : undefined
  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0
  }, [p?.id, tab])

  const mineOf = (x: OtpPlayer) => {
    const games = history.filter((h) => h.championKey === builds?.championKey && h.buildLabel === (x.alias ?? x.name) && h.win !== null)
    const w = games.filter((h) => h.win).length
    return { w, l: games.length - w }
  }
  const photoOf = (x: OtpPlayer, size: number) => <Photo key={x.id} p={x} sd={sd} size={size} champ={x.kind === 'Vs oponente' && builds?.opponentKey ? champs[builds.opponentKey] : champ} />
  const use = async () => {
    setBusy(true)
    setResult(null)
    setView(p.id)
    try {
      await selectPlayer(index)
      if (connected) setResult({ id: p.id, r: await window.companion.draft.importBuild() })
    } finally {
      setBusy(false)
    }
  }

  const group = (x: OtpPlayer) => (x.kind === 'Estilo' ? 'Estilos' : isPlayerBuild(x) ? 'Monos' : '')
  return (
    <>
      <nav aria-label="Builds" className="flex w-[216px] shrink-0 flex-col rounded-xl border border-border bg-surface/60 xl:w-[232px]">
        <div className="flex items-baseline justify-between px-3.5 pb-1.5 pt-3">
          <h3 className="truncate text-[14.5px] font-semibold">Builds de {champ?.name ?? '…'}</h3>
          <span className="text-[13px] text-muted">{builds?.loading ? <Loader2 size={13} className="animate-spin" /> : list.length || ''}</span>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-2 pb-2">
          {list.map((x, i) => (
            <div key={x.id}>
              {group(x) && group(x) !== (i ? group(list[i - 1]) : '') && (
                <div className="flex items-center gap-2 px-1.5 pb-1 pt-1.5 text-[12px] text-muted">{group(x)}<span className="h-px flex-1 bg-border" /></div>
              )}
              <Row p={x} sd={sd} enemy={enemyName} photo={photoOf(x, 38)} on={i === index} chosen={i === selected} onClick={() => setView(x.id)} />
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-1.5 border-t border-border p-2.5">
          {champ && (
            <button type="button" onClick={() => openChampion(champ.key, builds?.lane ?? null)} className="rounded-lg py-1 text-[12.5px] text-muted hover:text-gold">
              Ver página do campeão
            </button>
          )}
          <button type="button" aria-expanded={pool} onClick={onPool} className="rounded-lg border border-border py-1.5 text-[13px] hover:border-gold/40">
            {pool ? 'Esconder a sua pool' : 'Ver a sua pool'}
          </button>
        </div>
      </nav>

      <section ref={scroller} className="@container flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto pr-1">
        <StylePicker />
        {builds?.monoProgress && (
          <div className="flex items-center gap-2 text-[12.5px] text-muted">
            <Loader2 size={13} className="shrink-0 animate-spin" /> Lendo as partidas dos Monos para ver o que eles fazem contra {enemyName ?? 'o seu oponente'}: {builds.monoProgress.done} de {builds.monoProgress.total}
          </div>
        )}
        {p?.build ? (
          <Detail
            p={p}
            tab={tab}
            onTab={onTab}
            teams={teams}
            note={note}
            ctx={{ champ: champ?.name ?? '', enemy: enemyName, players: list, sd, mine: mineOf(p) }}
            champId={champ?.id ?? null}
            champKey={builds!.championKey}
            photo={photoOf(p, 60)}
            on={index === selected}
            connected={connected}
            busy={busy}
            result={result?.id === p.id ? result.r : null}
            canOpen={(id) => list.some((x) => x.id === id)}
            onOpen={setView}
            onUse={() => void use()}
            onRune={(k) => { setResult(null); setView(p.id); void window.companion.draft.chooseRune(index, k) }}
            onFavorite={() => void window.companion.draft.toggleFavorite(index)}
          />
        ) : (
          <div className="rounded-xl border border-border bg-surface/60 p-4 text-[13px] text-muted">{!builds || builds.loading ? 'Buscando builds…' : (builds.error ?? 'Nenhuma build encontrada.')}</div>
        )}
        {children}
      </section>
    </>
  )
}

const titleOf = (p: OtpPlayer) => p.alias ?? p.name

function Row({ p, sd, enemy, photo, on, chosen, onClick }: { p: OtpPlayer; sd: StaticData | null; enemy: string | null; photo: React.ReactNode; on: boolean; chosen: boolean; onClick: () => void }) {
  const s = p.evidence ? p.stats : undefined
  const title = p.evidence && p.evidence.scope === 'opponent' ? `Contra ${enemy ?? 'o oponente'}` : titleOf(p)
  const sub = s ? plural(s.games, 'jogo', 'jogos') : isPlayerBuild(p) ? `${p.kind === 'Maior WR' ? 'Mais ganha' : tierPt(p.tier)} · ${p.region}` : p.region
  const first = p.build?.coreItems[0]
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={`flex w-full items-center gap-2.5 rounded-[11px] border p-1.5 text-left ${on ? 'border-gold bg-gold/10' : 'border-transparent hover:bg-surface-2'}`}>
      <span className="relative shrink-0">
        {photo}
        {chosen && <span title="Build escolhida" className="absolute -bottom-1 -right-1 grid h-[17px] w-[17px] place-items-center rounded-full bg-gold text-base"><Check size={11} strokeWidth={3.5} /></span>}
      </span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block truncate text-[13.5px] font-semibold">{title}</span>
        <span className="block truncate text-[12px] text-muted">{sub}</span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        {s ? <b className="text-[13px] leading-none tabular-nums">{s.wins}-{s.games - s.wins}</b>
          : p.winRate > 0 && <b className={`text-[13px] leading-none tabular-nums ${p.winRate >= 55 && p.games >= FEW_GAMES ? 'text-positive' : ''}`}>{Math.round(p.winRate)}%</b>}
        {first && <ItemIcon id={first} sd={sd} size={20} />}
      </span>
    </button>
  )
}

interface DetailProps {
  tab: DeskTab
  onTab: (t: DeskTab) => void
  teams: React.ReactNode
  note: React.ReactNode
  p: OtpPlayer
  ctx: Ctx
  champId: string | null
  champKey: string
  photo: React.ReactNode
  on: boolean
  connected: boolean
  busy: boolean
  result: ImportResult | null
  canOpen: (id: string) => boolean
  onOpen: (id: string) => void
  onUse: () => void
  onRune: (keystone: number) => void
  onFavorite: () => void
}

function Detail(a: DetailProps) {
  const { p, ctx, on } = a
  const { sd } = ctx
  const b = p.build!
  const s = p.stats
  const kind = KIND[p.kind]
  const ordered = hasItemOrder(p)
  const ans = compAnswer(p, sd)
  // As partidas contra o oponente são as mesmas em qualquer build aberta.
  const vs = ctx.players.find((x) => x.monos?.length)
  const tabs: [DeskTab, string][] = [['build', 'Build'], ['skills', 'Skills e situacionais'], ...(vs ? [['monos', 'Quem jogou'] as [DeskTab, string]] : []), ['teams', 'Times'], ['note', 'Sua nota']]
  const tab = tabs.some(([t]) => t === a.tab) ? a.tab : 'build'
  const hints = (p.hints ?? []).filter((h) => h.id !== s?.next?.id)
  // "Em uso" só depois de importar de verdade; escolhida sem importar mostra o Importar.
  const done = on && (!a.connected || Boolean(a.result?.ok))
  const label = a.connected ? (done ? 'Em uso' : 'Importar') : on ? 'Escolhida' : 'Usar'
  const scope = p.evidence ? evidenceScope(p.evidence, ctx.enemy) : null
  const tag = 'rounded-md border bg-base/80 px-1.5 py-px text-[12px]'
  return (
    <article className="rounded-xl border border-border bg-surface">
      <header className="relative overflow-hidden rounded-t-xl">
        {a.champId && <img key={a.champId} src={`dd://cdn/img/champion/splash/${a.champId}_0.jpg`} alt="" draggable={false} onError={(e) => (e.currentTarget.style.display = 'none')} className="absolute right-0 top-0 h-full w-[78%] object-cover object-[60%_24%]" />}
        <div className="absolute inset-0" style={{ background: 'linear-gradient(90deg,#1a1d22 26%,#1a1d22cc 55%,#1a1d2255),linear-gradient(transparent 60%,#1a1d22)' }} />
        <div className="relative flex min-h-[92px] items-center gap-4 px-4.5 py-2">
          <div className="shrink-0">{a.photo}</div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h3 className="min-w-0 text-[20px] font-bold leading-tight">{p.evidence ? `Monos contra ${ctx.enemy ?? 'o oponente'}` : titleOf(p)}</h3>
              {kind.label !== titleOf(p) && <span className={`${tag} ${kind.cls}`}>{kind.label}</span>}
              {p.proStreamer && <span className={`${tag} border-border text-muted`}>{/^pro$/i.test(p.proStreamer) ? 'Pro' : p.proStreamer}</span>}
              {p.vsComp && <span title={ans ?? undefined} className={`${tag} flex items-center gap-1 border-positive/40 text-positive`}><Shield size={11} /> {p.vsComp}</span>}
              {p.games < FEW_GAMES && !p.evidence && <span className={`${tag} border-border text-muted`}>Poucos jogos</span>}
            </div>
            {isPlayerBuild(p) && <div className="mt-1 text-[13px] text-text/80">{[p.team, `${tierPt(p.tier)}${p.lp ? `, ${nf(p.lp)} PDL` : ''}`, REGION[p.region] ?? p.region].filter(Boolean).join(' · ')}</div>}
            <p className="mt-1 text-[13.5px] leading-snug text-text/85">
              {p.evidence?.scope === 'opponent' && p.monos ? `O que ${plural(p.monos.length, 'mono', 'monos')} de ${ctx.champ} ${p.monos.length === 1 ? 'usou' : 'usaram'} em ${plural(p.evidence.here.games, 'jogo recente', 'jogos recentes')}.` : p.kind === 'Maior WR' || !isPlayerBuild(p) || p.playRate === null ? buildReason(p, ctx) : `Joga ${ctx.champ} em ${Math.round(p.playRate * 100)}% das partidas.`}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-2">
            <button
              type="button"
              disabled={a.busy}
              onClick={a.onUse}
              title={a.connected ? 'Escolhe a build e importa runas, feitiços e itens' : 'Escolhe a build. Conecte o cliente do LoL para importar.'}
              className="flex items-center gap-2 rounded-lg bg-gold px-4.5 py-2.5 text-[15px] font-semibold text-base hover:brightness-110"
            >
              {a.busy ? <Loader2 size={16} className="animate-spin" /> : done ? <Check size={16} strokeWidth={3} /> : <Download size={16} />}
              {label}
            </button>
            <button type="button" onClick={a.onFavorite} className="flex items-center gap-1.5 text-[12.5px] text-text/85 hover:text-gold">
              <Star size={13} className={p.kind === 'Favorita' ? 'fill-gold text-gold' : ''} /> {p.kind === 'Favorita' ? 'tirar das favoritas' : 'salvar como favorita'}
            </button>
          </div>
        </div>
      </header>

      <div role="tablist" className="flex flex-wrap border-b border-border px-2.5">
        {tabs.map(([t, name]) => (
          <button key={t} type="button" role="tab" aria-selected={t === tab} onClick={() => a.onTab(t)} className={`relative whitespace-nowrap px-2 py-2 text-[13.5px] font-semibold ${t === tab ? 'text-gold' : 'text-muted hover:text-text'}`}>
            {name}
            {t === tab && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-gold" />}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2 px-4.5 py-2">
        {a.result && <div role="status" className={`text-[12.5px] ${a.result.ok ? 'text-positive' : 'text-negative'}`}>{a.result.message}</div>}
        {tab === 'build' && (
          <>
        <Tiles p={p} ctx={ctx} />
        {ctx.mine.w + ctx.mine.l > 0 && <p className="text-[13px] text-muted">Com essa build você tem <b className="text-positive">{plural(ctx.mine.w, 'vitória', 'vitórias')}</b> e <b className="text-negative">{plural(ctx.mine.l, 'derrota', 'derrotas')}</b>.</p>}
        {isPlayerBuild(p) && <Changes p={p} ctx={ctx} />}

        {(b.runes || b.spells) && (
          <div>
            <Head title="Runas e feitiços" side={s ? (scope ?? (isPlayerBuild(p) ? `últimos ${plural(s.games, 'jogo', 'jogos')} dele na rota` : `${plural(s.games, 'jogo', 'jogos')} dos Monos`)) : undefined} />
            <div className="flex flex-col gap-3 @[560px]:flex-row">
              {b.runes && <Runes page={b.runes} sd={sd} used={s ? [s.runeGames, s.games] : null} />}
              {b.spells && <Spells p={p} sd={sd} />}
            </div>
            <RuneChoices p={p} ctx={ctx} onRune={a.onRune} />
          </div>
        )}

        <Part>
          <Head title={ordered ? 'Itens na ordem' : 'Itens principais'} side={s ? 'minuto em que costumam ser fechados' : undefined} />
          <Items p={p} sd={sd} ordered={ordered} />
        </Part>

          </>
        )}
        {tab === 'skills' && (
          <>
        {b.skillOrder.length > 0 && (
          <div>
            <Head title="Ordem de skills" side={b.skillPriority.join(', depois ')} />
            <Skills order={b.skillOrder} champKey={a.champKey} sd={sd} />
          </div>
        )}

        {hints.length > 0 && (
          <Part>
            <Head title="Se a partida pedir" />
            <div className="grid grid-cols-1 gap-2.5 @[480px]:grid-cols-2">
              {hints.map((h) => (
                <div key={h.id} className={`flex items-center gap-2.5 rounded-[10px] border px-2.5 py-2 ${h.hot ? 'border-gold/70 bg-gold/10' : 'border-border bg-base/50'}`}>
                  <ItemIcon id={h.id} sd={sd} size={36} />
                  <div className="min-w-0 leading-tight">
                    <div className="text-[13px] font-semibold">{itemName(h.id, sd)}</div>
                    <div className={`mt-0.5 text-[12.5px] ${h.hot ? 'text-gold' : 'text-muted'}`}>{h.why ?? itemRole(h.id, sd)}</div>
                  </div>
                </div>
              ))}
            </div>
          </Part>
        )}

            {b.skillOrder.length === 0 && hints.length === 0 && <p className="text-[13px] text-muted">Sem ordem de skills nem itens situacionais nesta build.</p>}
          </>
        )}
        {tab === 'monos' && vs && (
          <div>
            <Head title={`Quem jogou ${vs.evidence ? evidenceScope(vs.evidence, ctx.enemy) : 'na rota'}`} side="vitórias em verde" />
            <Who p={vs} sd={sd} canOpen={a.canOpen} onOpen={(id) => { a.onOpen(id); a.onTab('build') }} />
          </div>
        )}
        {tab === 'teams' && a.teams}
        {tab === 'note' && a.note}
      </div>
    </article>
  )
}

const Part = ({ children }: { children: React.ReactNode }) => <div className="border-t border-border pt-2.5">{children}</div>
const Head = ({ title, side }: { title: string; side?: string }) => (
  <div className="mb-2 flex items-baseline justify-between gap-3">
    <h4 className="text-[14.5px] font-semibold">{title}</h4>
    {side && <span className="text-right text-[13px] text-muted">{side}</span>}
  </div>
)
const Bar = ({ value, of, className = '' }: { value: number; of: number; className?: string }) => (
  <span className={`h-[7px] overflow-hidden rounded-full bg-surface-2 ${className}`}><span className="block h-full rounded-full bg-gold" style={{ width: `${of ? (value / of) * 100 : 0}%` }} /></span>
)

/** Os três números que mais explicam a build. */
function Tiles({ p, ctx }: { p: OtpPlayer; ctx: Ctx }) {
  const s = p.stats
  const first = s?.core[0]
  const ks = p.build?.runes ? ctx.sd?.runes[String(p.build.runes.selectedPerkIds[0])]?.name : null
  const t: { big: string; small: string; cls?: string }[] = []
  if (!p.evidence && p.winRate > 0) t.push({ big: `${Math.round(p.winRate)}%`, small: `de vitórias em ${plural(p.games, 'jogo', 'jogos')}`, cls: p.games < FEW_GAMES ? 'text-muted' : p.winRate >= 55 ? 'text-positive' : undefined })
  if (isPlayerBuild(p)) {
    if (p.kda != null) t.push({ big: `${d1(p.kda)} de KDA`, small: p.damageShare != null ? `e ${Math.round(p.damageShare * 100)}% do dano do time` : `com ${ctx.champ}` })
    if (s && ctx.enemy) t.push({ big: plural(s.vsGames ?? 0, 'jogo', 'jogos'), small: `${s.vsGames === 1 ? 'recente' : 'recentes'} contra ${ctx.enemy}` })
  } else if (s) {
    if (ks && s.runeGames > 0) t.push({ big: `${nf(s.runeGames)} de ${nf(s.games)}`, small: `usaram ${ks}`, cls: 'text-gold' })
    if (first && first.games > 0) t.push({ big: `${nf(first.games)} de ${nf(first.of)}`, small: hasItemOrder(p) ? `${itemName(first.id, ctx.sd)} no 1º item` : `fizeram ${itemName(first.id, ctx.sd)}`, cls: 'text-gold' })
    if (p.evidence) t.push({ big: plural(s.wins, 'vitória', 'vitórias'), small: `e ${plural(s.games - s.wins, 'derrota', 'derrotas')} nesses jogos`, cls: s.wins * 2 > s.games ? 'text-positive' : undefined })
  }
  if (!t.length) return null
  return (
    <div className="grid auto-cols-fr grid-flow-col gap-2.5">
      {t.map((x) => (
        <div key={x.small} className="min-w-0 rounded-[10px] bg-base/60 px-3 py-1.5">
          <div className={`text-[17px] font-bold leading-tight tabular-nums ${x.cls ?? ''}`}>{x.big}</div>
          <div className="text-[12.5px] leading-tight text-muted">{x.small}</div>
        </div>
      ))}
    </div>
  )
}

/** O que esse player faz de diferente da recomendada (ou da mais popular, sem oponente). */
function Changes({ p, ctx }: { p: OtpPlayer; ctx: Ctx }) {
  const sd = ctx.sd
  const ref = ctx.players.find((x) => x.kind === 'Vs oponente') ?? ctx.players.find((x) => x.kind === 'Mais popular')
  const a = ref?.build
  const b = p.build
  if (!ref || !a || !b) return null
  const other = (s: readonly number[] | null) => s?.find((x) => x !== FLASH)
  const rune = (id: number | undefined) => (id ? <RuneIcon id={id} sd={sd} size={28} /> : null)
  const spell = (id: number | undefined) => (id ? <SpellIcon id={id} sd={sd} size={28} /> : null)
  const ksA = a.runes?.selectedPerkIds[0], ksB = b.runes?.selectedPerkIds[0]
  const spA = other(a.spells), spB = other(b.spells)
  const diffs: { from: React.ReactNode; to: React.ReactNode; text: string }[] = []
  if (ksA && ksB && ksA !== ksB) diffs.push({ from: rune(ksA), to: rune(ksB), text: `${sd?.runes[String(ksB)]?.name ?? 'Outra runa'} na principal` })
  if (a.coreItems[0] && b.coreItems[0] && a.coreItems[0] !== b.coreItems[0]) diffs.push({ from: <ItemIcon id={a.coreItems[0]} sd={sd} size={28} />, to: <ItemIcon id={b.coreItems[0]} sd={sd} size={28} />, text: `${itemName(b.coreItems[0], sd)} é o 1º item` })
  if (spA && spB && spA !== spB) diffs.push({ from: spell(spA), to: spell(spB), text: `${sd?.spells[String(spB)]?.name ?? 'Outro feitiço'} no lugar` })
  if (a.runes && b.runes && a.runes.subStyleId !== b.runes.subStyleId) diffs.push({ from: rune(a.runes.subStyleId), to: rune(b.runes.subStyleId), text: `${sd?.runes[String(b.runes.subStyleId)]?.name ?? 'Outra árvore'} na secundária` })
  const name = ref.kind === 'Vs oponente' ? 'recomendada' : 'mais popular'
  return (
    <div className="rounded-[11px] border border-violet-400/30 bg-violet-400/[0.07] px-3 py-2 @[560px]:flex @[560px]:items-center @[560px]:gap-4">
      <div className={`flex items-center gap-2 text-[13px] font-semibold leading-tight ${diffs.length ? 'max-w-[124px] shrink-0' : ''}`}><GitCompare size={15} className="shrink-0 text-violet-300" /> {diffs.length ? `O que muda da ${name}` : `Igual à ${name} na runa, feitiços e 1º item`}</div>
      {diffs.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 @[560px]:mt-0">
          {diffs.map((d) => (
            <div key={d.text} className="flex items-center gap-1.5 text-[12.5px] leading-tight">
              <span className="opacity-40 grayscale">{d.from}</span><span className="text-muted">›</span>{d.to}
              <span className="max-w-[100px]">{d.text}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function Runes({ page, sd, used }: { page: RunePage; sd: StaticData | null; used: [number, number] | null }) {
  const [ks, ...rest] = page.selectedPerkIds
  const line = (id: number) => <div key={id} className="flex min-h-[28px] items-center gap-1.5 text-[12.5px] leading-[14px]"><RuneIcon id={id} sd={sd} size={24} /><span>{sd?.runes[String(id)]?.name}</span></div>
  return (
    <div className="min-w-0 flex-1 rounded-[11px] bg-base/60 px-3 py-2.5">
      <div className="flex items-center gap-3">
        <span className="rounded-full border border-gold/60 bg-base p-0.5"><RuneIcon id={ks} sd={sd} size={40} /></span>
        <div className="min-w-0 flex-1">
          <div className="text-[16px] font-bold leading-tight">{sd?.runes[String(ks)]?.name}</div>
          {used && used[0] > 0 && <div className="mt-1.5 flex items-center gap-2 text-[13px]"><Bar value={used[0]} of={used[1]} className="w-[110px] max-w-[40%]" /><span className="text-muted"><b className="text-text tabular-nums">{nf(used[0])} de {nf(used[1])}</b> jogos</span></div>}
        </div>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-0.5">{rest.slice(0, 3).map(line)}</div>
        <div className="flex flex-col gap-0.5 border-l border-border pl-3">
          {rest.slice(3, 5).map(line)}
          <div className="mt-0.5 flex gap-1.5">{rest.slice(5, 8).map((id, i) => <ShardIcon key={i} id={id} size={16} />)}</div>
        </div>
      </div>
    </div>
  )
}

function Spells({ p, sd }: { p: OtpPlayer; sd: StaticData | null }) {
  const flashKey = useApp((s) => s.data?.settings.flashKey ?? 'D')
  const name = (id: number) => sd?.spells[String(id)]?.name ?? ''
  const pair = orderSpells(p.build!.spells!, flashKey)
  const list = p.stats?.spells ?? []
  // Com Flash nas duas, mostra só o outro feitiço; sem Flash, os dois.
  const shown = (ids: readonly number[]) => (ids.includes(FLASH) ? ids.filter((x) => x !== FLASH) : ids)
  const mine = [...pair].sort().join()
  return (
    <div className="rounded-[11px] bg-base/60 px-3 py-2.5 @[560px]:w-[206px]">
      <div className="flex items-center gap-3">
        {pair.map((id, i) => (
          <span key={id} className="relative shrink-0"><SpellIcon id={id} sd={sd} size={40} /><b className="absolute -bottom-1.5 -right-1.5 rounded border border-gold/50 bg-base px-1 text-[11px] leading-[15px] text-gold">{i ? 'F' : 'D'}</b></span>
        ))}
        <b className="min-w-0 text-[14px] leading-tight">{shown(pair).map(name).join(' e ')}</b>
      </div>
      {list.length > 0 && (
        <div className="mt-3 flex flex-col gap-1.5">
          {list.map((x) => {
            const me = [...x.ids].sort().join() === mine
            return (
              <div key={x.ids.join()} className="flex items-center gap-2 text-[13px]">
                <span className="flex shrink-0 gap-0.5">{shown(x.ids).map((id) => <SpellIcon key={id} id={id} sd={sd} size={22} />)}</span>
                <span className={`min-w-0 flex-1 truncate ${me ? '' : 'text-muted'}`}>{shown(x.ids).map(name).join(' e ')}</span>
                <Bar value={x.games} of={p.stats!.games} className="w-12 shrink-0" />
                <b className={`w-7 shrink-0 text-right tabular-nums ${me ? '' : 'text-muted'}`}>{nf(x.games)}</b>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function Items({ p, sd, ordered }: { p: OtpPlayer; sd: StaticData | null; ordered: boolean }) {
  const b = p.build!
  const s = p.stats
  const steps: { label: string; step: ItemStep; exact: boolean }[] = b.coreItems.map((id, i) => ({ label: ordered ? `${i + 1}º` : 'Item', step: s?.core[i] ?? { id, minute: null, games: 0, of: 0 }, exact: ordered }))
  if (s?.next) steps.push({ label: `${steps.length + 1}º`, step: s.next, exact: false })
  if (b.boots) {
    // A bota entra no lugar certo pela hora em que eles fecham.
    const boots = { label: 'Bota', step: s?.boots ?? { id: b.boots, minute: null, games: 0, of: 0 }, exact: false }
    const m = boots.step.minute
    const at = m === null ? 0 : steps.findIndex((x) => x.step.minute !== null && x.step.minute > m)
    steps.splice(at < 0 ? steps.length : at, 0, boots)
  }
  const count = ({ step: x, exact }: (typeof steps)[number]) => (!x.games || !x.of ? null : exact ? `${nf(x.games)} de ${nf(x.of)}` : `${Math.round((x.games / x.of) * 100)}%`)
  const cell = 'flex w-[78px] flex-col items-center text-center'
  return (
    <div className="flex flex-wrap items-start justify-between gap-y-4">
      {b.startItems.length > 0 && (
        <div className={cell}>
          <span className="mb-1 text-[12px] text-muted">Começo</span>
          <div className="flex h-[46px] items-center gap-0.5">{b.startItems.slice(0, 2).map((id, i) => <ItemIcon key={i} id={id} sd={sd} size={b.startItems.length > 1 ? 34 : 46} />)}</div>
          <span className="mt-1 text-[12.5px] leading-tight">{itemName(b.startItems[0], sd)}</span>
        </div>
      )}
      {steps.map((x, i) => (
        <span key={`${x.label}${x.step.id}`} className="contents">
          {(i > 0 || b.startItems.length > 0) && <span className="mt-9 text-muted">{ordered ? '›' : ''}</span>}
          <div className={cell}>
            <span className="mb-1 whitespace-nowrap text-[12px] text-muted">{x.label}{x.step.minute !== null && <b className="ml-1.5 tabular-nums text-gold">{x.step.minute} min</b>}</span>
            <ItemIcon id={x.step.id} sd={sd} size={46} />
            <span className="mt-1 line-clamp-2 text-[12.5px] leading-tight">{itemName(x.step.id, sd)}</span>
            {count(x) && <span className="text-[12px] leading-tight tabular-nums text-muted">{count(x)}</span>}
          </div>
        </span>
      ))}
    </div>
  )
}

function Skills({ order, champKey, sd }: { order: string[]; champKey: string; sd: StaticData | null }) {
  return (
    <div className="flex flex-col gap-1">
      {['Q', 'W', 'E', 'R'].map((k) => (
        <div key={k} className="flex items-center gap-1">
          <span className="mr-1.5 flex items-center gap-1.5"><b className="w-3 text-[12px] text-muted">{k}</b><AbilityIcon champKey={champKey} skill={k} sd={sd} size={26} /></span>
          {order.slice(0, 18).map((x, i) => (
            <span key={i} className={`grid h-[26px] min-w-0 flex-1 place-items-center rounded-[5px] text-[12px] font-semibold tabular-nums ${x !== k ? 'bg-base/60' : k === 'R' ? 'bg-gold text-base' : 'bg-gold/25 text-gold-soft'}`}>{x === k ? i + 1 : ''}</span>
          ))}
        </div>
      ))}
    </div>
  )
}

function Who({ p, sd, canOpen, onOpen }: { p: OtpPlayer; sd: StaticData | null; canOpen: (id: string) => boolean; onOpen: (id: string) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      {p.monos!.map((m) => {
        const open = canOpen(m.id)
        const many = m.wins + m.losses > 6
        return (
          <button key={m.id} type="button" disabled={!open} onClick={() => onOpen(m.id)} className="flex w-full items-center gap-2.5 rounded-[9px] bg-base/60 px-2.5 py-2 text-left enabled:hover:bg-surface-2">
            <Photo p={{ ...p, tier: 'x', iconId: m.iconId }} sd={sd} champ={undefined} size={32} />
            <b className="w-[104px] shrink-0 truncate text-[13.5px]">{m.name}</b>
            <span title={`${plural(m.wins, 'vitória', 'vitórias')} e ${plural(m.losses, 'derrota', 'derrotas')}`} className="flex w-[72px] shrink-0 flex-wrap gap-1 text-[12.5px] font-semibold tabular-nums">
              {many ? <><span className="text-positive">{m.wins}V</span><span className="text-negative">{m.losses}D</span></> : [...Array(m.wins + m.losses)].map((_, i) => <i key={i} className={`h-2 w-2 rounded-full ${i < m.wins ? 'bg-positive' : 'bg-negative'}`} />)}
            </span>
            <RuneIcon id={m.rune} sd={sd} size={28} />
            {m.spells.filter((x) => x !== FLASH).slice(0, 1).map((x) => <SpellIcon key={x} id={x} sd={sd} size={26} />)}
            <span className="hidden min-w-0 flex-1 items-center gap-1 overflow-hidden @[520px]:flex">
              {m.items.map((id, i) => <span key={id} className="flex items-center gap-1">{i > 0 && <span className="text-[12px] text-muted">›</span>}<ItemIcon id={id} sd={sd} size={28} /></span>)}
            </span>
            {open && <span className="ml-auto text-[13px] text-gold">ver</span>}
          </button>
        )
      })}
    </div>
  )
}
