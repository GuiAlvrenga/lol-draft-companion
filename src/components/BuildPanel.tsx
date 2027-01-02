import { AlertTriangle, ArrowRight, Check, ChevronDown, Download, GitCompare, Loader2, Shield, Star, Swords, Trophy, User, Users } from 'lucide-react'
import { useState } from 'react'
import { buildReason, compAnswer, diffFromPopular, evidenceScope, FEW_GAMES, hasItemOrder, isArenaBuild, isPlayerBuild, itemName, type ReasonContext } from '../../shared/buildReasons'
import type { ImportResult, MonoCount, OtpPlayer, StaticData } from '../../shared/types'
import { orderSpells } from '../../shared/types'
import { useApp } from '../store/appStore'
import { ItemIcon, itemRole, RuneIcon, RunesRow, SkillGrid, SpellIcon, tierPt } from './build'
import { StylePicker } from './StylePicker'
import { ChampionIcon } from './ui'

const nf = (n: number) => n.toLocaleString('pt-BR')
const d1 = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
export const REGION: Record<string, string> = { KR: 'Coreia', EUW: 'Europa Oeste', EUN: 'Europa Leste', NA: 'América do Norte', BR: 'Brasil' }

export const KIND: Record<string, { cls: string; label: string }> = {
  Favorita: { cls: 'border-gold/60 bg-gold/15 text-gold', label: 'Sua favorita' },
  'Vs oponente': { cls: 'border-violet-400/50 bg-violet-400/10 text-violet-300', label: 'Recomendada' },
  'Mais popular': { cls: 'border-sky-400/40 bg-sky-400/10 text-sky-300', label: 'Mais popular' },
  'Maior WR': { cls: 'border-positive/40 bg-positive/10 text-positive', label: 'Quem mais ganha' },
  Estilo: { cls: 'border-orange-400/40 bg-orange-400/10 text-orange-300', label: 'Estilo' },
  Mono: { cls: 'border-gold/40 bg-gold/10 text-gold', label: 'Mono' },
  Main: { cls: 'border-border bg-surface-2 text-text', label: 'Main' },
  Especialista: { cls: 'border-border bg-surface-2 text-muted', label: 'Especialista' },
}

export type Ctx = ReasonContext & { mine: { w: number; l: number } }

/** Builds do campeão em cards: o motivo de cada uma, e os detalhes ao clicar. */
export function BuildPanel({ enemyName }: { enemyName: string | null }) {
  const id = useApp((s) => (s.builds ? `${s.builds.championKey}:${s.builds.mode ?? 'SR'}:${s.builds.opponentKey ?? ''}` : null))
  // Trocou o campeão ou o oponente: fecha os detalhes e esquece a importação anterior.
  return id ? <BuildChooser key={id} enemyName={enemyName} /> : null
}

function BuildChooser({ enemyName }: { enemyName: string | null }) {
  const builds = useApp((s) => s.builds)!
  const selected = useApp((s) => s.selectedPlayer)
  const selectPlayer = useApp((s) => s.selectPlayer)
  const sd = useApp((s) => s.staticData)
  const champs = useApp((s) => s.championsByKey)
  const history = useApp((s) => s.data?.history ?? [])
  const connected = useApp((s) => s.lcu?.connected ?? false)
  const openChampion = useApp((s) => s.openChampion)
  const [open, setOpen] = useState<string | null>(null)
  const [all, setAll] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [result, setResult] = useState<{ id: string; r: ImportResult } | null>(null)
  const champ = champs[builds.championKey]
  const list = builds.players

  const use = async (p: OtpPlayer, i: number) => {
    setBusy(p.id)
    setResult(null)
    try {
      await selectPlayer(i)
      if (connected) setResult({ id: p.id, r: await window.companion.draft.importBuild() })
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <StylePicker />
      <section>
        <h3 className="mb-2.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
          <Trophy size={13} /> Escolha a build de {champ?.name ?? '…'}
          {builds.loading && <Loader2 size={13} className="animate-spin" />}
          {champ && (
            <button type="button" onClick={() => openChampion(champ.key, builds.lane ?? null)} className="normal-case tracking-normal text-muted underline decoration-dotted underline-offset-2 hover:text-gold">
              ver página do campeão
            </button>
          )}
          {list.length > 4 && (
            <button type="button" onClick={() => setAll(!all)} className="ml-auto normal-case tracking-normal text-gold hover:brightness-125">
              {all ? 'Mostrar menos' : `Ver todas (${list.length})`}
            </button>
          )}
        </h3>
        {builds.monoProgress && (
          <div className="mb-2.5 flex items-center gap-2 text-[12px] text-muted">
            <Loader2 size={13} className="animate-spin" /> Lendo as partidas dos Monos para ver o que eles fazem contra {enemyName ?? 'o seu oponente'}: {builds.monoProgress.done} de {builds.monoProgress.total}
          </div>
        )}
        {list.length === 0 && <div className="rounded-xl border border-border bg-surface/60 p-4 text-[12.5px] text-muted">{builds.loading ? 'Buscando builds…' : (builds.error ?? 'Nenhuma build encontrada.')}</div>}
        <div className="flex flex-col gap-2.5">
          {list.map((p, i) => {
            // As 4 primeiras e a escolhida (que pode estar mais abaixo na lista).
            if (!all && i >= 4 && i !== selected) return null
            const label = p.alias ?? p.name
            const games = history.filter((h) => h.championKey === builds.championKey && h.buildLabel === label && h.win !== null)
            const w = games.filter((h) => h.win).length
            return (
              <BuildCard
                key={p.id}
                connected={connected}
                p={p}
                ctx={{ champ: champ?.name ?? '', enemy: enemyName, players: list, sd, mine: { w, l: games.length - w } }}
                photo={<Photo p={p} sd={sd} champ={p.kind === 'Vs oponente' && builds.opponentKey ? champs[builds.opponentKey] : champ} />}
                on={i === selected}
                open={open === p.id}
                busy={busy === p.id}
                result={result?.id === p.id ? result.r : null}
                champKey={builds.championKey}
                onToggle={() => setOpen(open === p.id ? null : p.id)}
                onRune={(k) => { setResult(null); void window.companion.draft.chooseRune(i, k) }}
                onUse={() => void use(p, i)}
                onFavorite={() => void window.companion.draft.toggleFavorite(i)}
              />
            )
          })}
        </div>
      </section>
    </>
  )
}

/** Foto: o ícone do perfil do jogador; nas builds sem jogador, o campeão. */
export function Photo({ p, sd, champ, size = 60 }: { p: OtpPlayer; sd: StaticData | null; champ: Parameters<typeof ChampionIcon>[0]['champion']; size?: number }) {
  const [bad, setBad] = useState(false)
  const box = { width: size, height: size }
  const border = size > 50 ? 'border-2' : 'border'
  if (isPlayerBuild(p) && p.iconId != null && sd && !bad)
    return <img src={`dd://cdn/${sd.version}/img/profileicon/${p.iconId}.png`} alt="" draggable={false} onError={() => setBad(true)} style={box} className={`shrink-0 rounded-full ${border} border-gold/50 object-cover`} />
  if (isPlayerBuild(p)) return <span style={box} className={`grid shrink-0 place-items-center rounded-full ${border} border-border bg-surface-2 text-muted`}><User size={Math.round(size * 0.43)} /></span>
  return <ChampionIcon champion={champ} size={size} />
}

function BuildCard(a: { p: OtpPlayer; connected: boolean; ctx: Ctx; photo: React.ReactNode; on: boolean; open: boolean; busy: boolean; result: ImportResult | null; champKey: string; onRune: (keystone: number) => void; onToggle: () => void; onUse: () => void; onFavorite: () => void }) {
  const { p, ctx, on, open } = a
  const sd = ctx.sd
  const b = p.build
  if (!b) return null
  const kind = KIND[p.kind]
  const few = p.games < FEW_GAMES && !isArenaBuild(p) && !p.evidence
  const title = p.alias ?? p.name
  // "Em uso" só depois de importar de verdade; escolhida sem importar mostra o Importar.
  const done = on && (!a.connected || Boolean(a.result?.ok))
  const label = !on ? 'Usar' : !a.connected ? 'Escolhida' : done ? 'Em uso' : 'Importar'
  const sub = isPlayerBuild(p)
    ? [p.team, `${tierPt(p.tier)}${p.lp ? ` ${nf(p.lp)} PDL` : ''}`, REGION[p.region] ?? p.region].filter(Boolean).join(' • ')
    : null
  return (
    <article className={`rounded-xl border transition ${on ? 'border-gold bg-gold/[0.05]' : 'border-border bg-surface/60 hover:border-gold/40'}`}>
      <div role="button" tabIndex={0} aria-expanded={open} onClick={a.onToggle} onKeyDown={(e) => e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), a.onToggle())} className="flex cursor-pointer gap-3.5 p-3.5">
        <div className="shrink-0">{a.photo}</div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="truncate text-[16px] font-semibold leading-tight">{title}</span>
                {kind.label !== title && <span className={`rounded border px-1.5 text-[11px] font-medium ${kind.cls}`}>{kind.label}</span>}
                {p.proStreamer && <span className="rounded border border-border px-1.5 text-[11px] text-muted">{/^pro$/i.test(p.proStreamer) ? 'Pro' : p.proStreamer}</span>}
                {p.vsComp && <span className="flex items-center gap-1 rounded border border-positive/40 bg-positive/10 px-1.5 text-[11px] text-positive"><Shield size={10} /> {p.vsComp}</span>}
                {few && <span className="rounded border border-border px-1.5 text-[11px] text-muted">Poucos jogos</span>}
              </div>
              {sub && <div className="mt-0.5 text-[12px] text-muted">{sub}</div>}
              <p className="mt-1 text-[13px] leading-snug">{buildReason(p, ctx)}</p>
            </div>
            {/* A Riot proíbe mostrar taxa de vitória de itens da Arena. */}
            <div className="shrink-0 text-right leading-tight tabular-nums">
              {p.evidence && <><div className="text-[22px] font-bold text-gold">{share(p.evidence.runes.find((r) => r.id === b.runes?.selectedPerkIds[0])?.games ?? 0, p.evidence.here.games)}</div><div className="text-[11px] text-muted">dos jogos com essa runa</div></>}
              {!p.evidence && !isArenaBuild(p) && p.winRate > 0 && <div className={`text-[22px] font-bold ${few ? 'text-muted' : p.winRate >= 55 ? 'text-positive' : 'text-text'}`}>{Math.round(p.winRate)}%</div>}
              {!p.evidence && <div className="text-[11px] text-muted">{!isArenaBuild(p) && p.winRate > 0 ? 'vitórias em ' : ''}{nf(p.games)} jogos</div>}
            </div>
          </div>
          <div className="mt-2.5 flex items-center gap-1.5">
            {b.runes && <RuneIcon id={b.runes.selectedPerkIds[0]} sd={sd} size={36} />}
            {b.boots && <ItemIcon id={b.boots} sd={sd} size={36} className="ml-1" />}
            {b.coreItems.slice(0, 4).map((id) => <ItemIcon key={id} id={id} sd={sd} size={36} />)}
            <span className="ml-auto flex items-center gap-1 text-[12px] text-muted">
              {open ? 'Fechar' : 'Detalhes'} <ChevronDown size={15} className={open ? 'rotate-180' : ''} />
            </span>
            <button
              type="button"
              disabled={a.busy}
              onClick={(e) => { e.stopPropagation(); a.onUse() }}
              title={a.connected ? 'Escolhe a build e importa runas, feitiços e itens' : 'Escolhe a build. Conecte o cliente do LoL para importar.'}
              className={`ml-1.5 flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-semibold ${on ? 'bg-gold text-base' : 'border border-gold/50 text-gold hover:bg-gold/10'}`}
            >
              {a.busy ? <Loader2 size={14} className="animate-spin" /> : done ? <Check size={14} strokeWidth={3} /> : <Download size={14} />}
              {label}
            </button>
          </div>
          <RuneChoices p={p} ctx={ctx} onRune={a.onRune} />
          {a.result && <div className={`mt-2 text-[11.5px] ${a.result.ok ? 'text-positive' : 'text-negative'}`}>{a.result.message}</div>}
        </div>
      </div>
      {open && <Details {...a} />}
    </article>
  )
}

/** As runas principais que eles usam, com o número de jogos. Clicar troca a build inteira pela daquela runa. */
export function RuneChoices({ p, ctx, onRune }: { p: OtpPlayer; ctx: Ctx; onRune: (keystone: number) => void }) {
  const opts = p.runeOptions ?? []
  if (opts.length < 2) return null
  const now = p.build?.runes?.selectedPerkIds[0]
  const where = p.evidence ? `Runas ${evidenceScope(p.evidence, ctx.enemy)}` : isPlayerBuild(p) ? 'Runas que ele usa' : 'Runas que eles usam'
  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
      <span className="mr-0.5 text-[11.5px] text-muted">{where}:</span>
      {opts.slice(0, 4).map((o) => {
        const k = o.runes!.selectedPerkIds[0]
        return (
          <button
            key={k}
            type="button"
            aria-pressed={k === now}
            onClick={(e) => { e.stopPropagation(); onRune(k) }}
            className={`flex items-center gap-1.5 rounded-full border py-0.5 pl-1 pr-2.5 text-[11.5px] ${k === now ? 'border-gold bg-gold/15 text-text' : 'border-border bg-surface-2 text-muted hover:border-gold/50'}`}
          >
            <RuneIcon id={k} sd={ctx.sd} size={20} /> {ctx.sd?.runes[String(k)]?.name ?? k}
            <b className="tabular-nums">{nf(o.games)} {o.games === 1 ? 'jogo' : 'jogos'}</b>
          </button>
        )
      })}
    </div>
  )
}

const share = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}%` : '–')

/** O que os Monos fizeram na situação: a conta junta e a de cada um. */
function Evidence({ p, ctx }: { p: OtpPlayer; ctx: Ctx }) {
  const e = p.evidence!
  const { rune: ks, item: first, spells } = e.pick
  const cell = (c: MonoCount) => [share(c.rune, c.games), share(c.spells, c.games), share(c.item, c.itemGames)]
  const row = 'grid grid-cols-[1fr_64px_64px_64px_64px] items-center gap-2 px-2.5 py-1'
  const num = 'text-center tabular-nums'
  return (
    <>
      <H>O que cada Mono fez {evidenceScope(e, ctx.enemy)}</H>
      <div className="mb-4 rounded-lg border border-border text-[12.5px]">
        <div className={`${row} border-b border-border py-2 text-[11px] text-muted`}>
          <span>Quantas vezes usou a recomendada</span>
          <span className="text-center">Jogos</span>
          <span className="flex justify-center"><RuneIcon id={ks} sd={ctx.sd} size={24} /></span>
          <span className="flex justify-center gap-0.5">{spells.map((s) => <SpellIcon key={s} id={s} sd={ctx.sd} size={22} />)}</span>
          <span className="flex justify-center">{first && <ItemIcon id={first} sd={ctx.sd} size={24} />}</span>
        </div>
        {e.players.map((m, i) => (
          <div key={`${m.name}${i}`} className={row}>
            <span className="truncate">{m.name} <span className="text-[11px] text-muted">{tierPt(m.tier)} {nf(m.lp)} PDL</span></span>
            <span className={`${num} text-muted`}>{m.games}</span>
            {cell(m).map((v, j) => <span key={j} className={num}>{v}</span>)}
          </div>
        ))}
        {[[`Todos ${evidenceScope(e, ctx.enemy)}`, e.here] as const, ...(e.scope === 'all' ? [] : [['Todos, contra qualquer um', e.overall] as const])].map(([name, c], i) => (
          <div key={name} className={`${row} ${i === 0 ? 'border-t border-border font-semibold' : 'pb-2 text-muted'}`}>
            <span className="truncate">{name}</span>
            <span className={num}>{c.games}</span>
            {cell(c).map((v, j) => <span key={j} className={num}>{v}</span>)}
          </div>
        ))}
      </div>
    </>
  )
}

function Details({ p, ctx, champKey, onFavorite }: { p: OtpPlayer; ctx: Ctx; champKey: string; onFavorite: () => void }) {
  const sd = ctx.sd
  const flashKey = useApp((s) => s.data?.settings.flashKey ?? 'D')
  const b = p.build!
  const df = diffFromPopular(p, ctx.players)
  const ans = compAnswer(p, sd)
  const cost = b.coreItems.slice(0, 2).reduce((x, id) => x + (sd?.items[String(id)]?.gold ?? 0), 0)
  const few = p.games < FEW_GAMES && !isArenaBuild(p) && !p.evidence
  const ordered = hasItemOrder(p)
  return (
    <div className="border-t border-border px-4 pb-4 pt-3.5">
      <H>Por que pegar essa</H>
      <ul className="mb-4 space-y-2 text-[13px] leading-snug">
        {isPlayerBuild(p) && (p.kda != null || p.damageShare != null) && (
          <Li icon={<Swords size={15} className="text-gold" />}>
            {p.kda != null && <>KDA de <b>{d1(p.kda)}</b> com {ctx.champ}</>}
            {p.damageShare != null && <>{p.kda != null ? ' e ' : ''}<b>{Math.round(p.damageShare * 100)}%</b> do dano do time</>}.
          </Li>
        )}
        {isPlayerBuild(p) && p.kind === 'Maior WR' && p.playRate !== null && (
          <Li icon={<User size={15} className="text-gold" />}>Joga {ctx.champ} em <b>{Math.round(p.playRate * 100)}%</b> das partidas.</Li>
        )}
        {!isPlayerBuild(p) && !isArenaBuild(p) && !p.evidence && (
          <Li icon={<Users size={15} className="text-gold" />}><b>{nf(p.games)}</b> partidas, com <b>{d1(p.winRate)}%</b> de vitórias.</Li>
        )}
        {ans && <Li icon={<Shield size={15} className="text-positive" />}>{ans}</Li>}
        {df && (df.enters.length ? (
          <Li icon={<GitCompare size={15} className="text-sky-300" />}>
            <span className="flex flex-wrap items-center gap-1.5">
              Diferente da mais popular: entra {df.enters.map((i) => <ItemIcon key={i} id={i} sd={sd} size={24} />)}
              {df.leaves.length > 0 && <>no lugar de {df.leaves.map((i) => <ItemIcon key={i} id={i} sd={sd} size={24} className="opacity-50" />)}</>}
            </span>
          </Li>
        ) : <Li icon={<GitCompare size={15} className="text-sky-300" />}>Os itens principais são os mesmos da mais popular.</Li>)}
        {ctx.mine.w + ctx.mine.l > 0 && <Li icon={<Star size={15} className="text-gold" />}>Você já usou: <b className="text-positive">{ctx.mine.w} vitórias</b> e <b className="text-negative">{ctx.mine.l} derrotas</b>.</Li>}
        {few && <Li icon={<AlertTriangle size={15} className="text-negative" />}>São só {p.games} partidas, então a taxa de vitória pode enganar.</Li>}
      </ul>

      {p.evidence && <Evidence p={p} ctx={ctx} />}
      <H>{ordered ? 'Itens, na ordem' : 'Itens principais'}{ordered && cost > 0 && <span className="ml-2 font-normal normal-case tracking-normal">os 2 primeiros custam {nf(cost)} de ouro</span>}</H>
      <div className="mb-4 flex items-start gap-1.5">
        {b.startItems.length > 0 && <Step label="Início">{b.startItems.map((id, i) => <ItemIcon key={i} id={id} sd={sd} size={30} />)}</Step>}
        {b.boots && <>{ordered && b.startItems.length > 0 && <Arrow />}<Step label="Bota" name={itemName(b.boots, sd) ?? undefined}><ItemIcon id={b.boots} sd={sd} size={44} /></Step></>}
        {b.coreItems.map((id, i) => (
          <span key={id} className="contents">{ordered && (i > 0 || b.boots || b.startItems.length > 0) && <Arrow />}<Step label={ordered ? `${i + 1}º` : 'Core'} name={itemName(id, sd) ?? undefined} role={itemRole(id, sd)}><ItemIcon id={id} sd={sd} size={44} /></Step></span>
        ))}
      </div>
      {b.situational.length > 0 && (
        <>
          <H>Depois, conforme a partida</H>
          <div className="mb-4 grid grid-cols-5 gap-2">
            {b.situational.slice(0, 5).map((id) => (
              <div key={id} className="flex flex-col items-center text-center">
                <ItemIcon id={id} sd={sd} size={36} />
                <span className="mt-1 text-[11px] leading-tight">{itemName(id, sd)}</span>
                <span className="text-[11px] text-muted">{itemRole(id, sd)}</span>
              </div>
            ))}
          </div>
        </>
      )}
      {(b.runes || b.spells) && <H>Runas e feitiços</H>}
      <div className={`flex items-center justify-between gap-3 ${b.runes || b.spells ? 'mb-4' : 'hidden'}`}>
        {b.runes ? <RunesRow page={b.runes} sd={sd} /> : <span className="text-[12px] text-muted">Sem runas</span>}
        {b.spells && <div className="flex gap-2">{orderSpells(b.spells, flashKey).map((s, i) => (
          <div key={s} className="flex flex-col items-center gap-0.5"><SpellIcon id={s} sd={sd} size={34} /><span className="text-[10px] text-muted">{i ? 'F' : 'D'}</span></div>
        ))}</div>}
      </div>
      {b.skillOrder.length > 0 && <><H>Ordem de skills: {b.skillPriority.join(' > ')}</H><SkillGrid build={b} champKey={champKey} sd={sd} /></>}
      <button type="button" onClick={onFavorite} className="mt-4 flex items-center gap-1.5 text-[12px] text-muted hover:text-gold">
        <Star size={14} className={p.kind === 'Favorita' ? 'fill-gold text-gold' : ''} /> {p.kind === 'Favorita' ? 'Remover dos favoritos' : 'Salvar como favorita'}
      </button>
    </div>
  )
}

const H = ({ children }: { children: React.ReactNode }) => <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">{children}</div>
const Li = ({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) => <li className="flex items-start gap-2.5"><span className="mt-0.5 shrink-0">{icon}</span><div>{children}</div></li>
const Arrow = () => <ArrowRight size={14} className="mt-10 shrink-0 text-muted" />
function Step({ label, name, role, children }: { label: string; name?: string; role?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center text-center">
      <span className="mb-1 text-[11px] font-semibold text-gold">{label}</span>
      <div className="flex min-h-[44px] flex-wrap items-center justify-center gap-0.5">{children}</div>
      {name && <span className="mt-1 text-[11px] leading-tight">{name}</span>}
      {role && <span className="text-[11px] text-muted">{role}</span>}
    </div>
  )
}
