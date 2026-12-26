import { Crown } from 'lucide-react'
import { useState } from 'react'
import type { DraftState, PickSignal, PickSignalId, Recommendation } from '../../shared/types'
import { useApp } from '../store/appStore'
import { Badge, ChampionIcon } from './ui'

const pct = (n: number) => `${n.toFixed(1).replace('.', ',')}%`

type Tone = 'pos' | 'neg' | 'even' | 'none'
/** Um campeão usa os limites de matchup do app; a média de um time varia menos, então o limite é menor. */
function tone({ id, wr }: PickSignal): Tone {
  if (wr === null) return 'none'
  const [good, bad] = id === 'allies' || id === 'enemies' ? [51, 49] : [52, 48.4]
  return wr >= good ? 'pos' : wr <= bad ? 'neg' : 'even'
}
const TEXT: Record<Tone, string> = { pos: 'text-positive', neg: 'text-negative', even: 'text-gold', none: 'text-muted' }
const WORD: Record<Tone, string> = { pos: 'Bom', neg: 'Ruim', even: 'Normal', none: '' }

type Labels = Record<PickSignalId, { text: string; role: string; short: string }>

/** Textos de cada comparação, com o nome do campeão quando ele já foi escolhido. */
function labels(draft: DraftState, signals: PickSignal[], name: (key: string) => string | undefined): Labels {
  const support = draft.myLane === 'UTILITY'
  const bot = support || draft.myLane === 'BOTTOM'
  const lane = support ? 'Sup' : bot ? 'ADC' : 'Oponente'
  const partner = support ? 'ADC' : 'Sup'
  const long = (short: string) => (short === 'Sup' ? 'suporte' : short)
  const who = (id: PickSignalId) => {
    const key = signals.find((s) => s.id === id)?.keys[0]
    return key ? name(key) : undefined
  }
  const vs = who('lane')
  const vsPartner = who('enemyPartner')
  const mine = who('myPartner')
  return {
    lane: { text: vs ? `Contra ${vs}` : bot ? `Contra o ${long(lane)} deles` : 'Contra o seu oponente', role: vs && bot ? `${lane} deles` : '', short: bot ? `${lane} deles` : lane },
    enemyPartner: { text: `Contra ${vsPartner ?? `o ${long(partner)} deles`}`, role: vsPartner ? `${partner} deles` : '', short: `${partner} deles` },
    myPartner: { text: `Com ${mine ?? `o seu ${long(partner)}`}`, role: mine ? `seu ${partner.replace('Sup', 'sup')}` : '', short: `Seu ${partner.replace('Sup', 'sup')}` },
    allies: { text: 'Com o seu time', role: '', short: 'Seu time' },
    enemies: { text: 'Contra o time deles', role: '', short: 'Time deles' },
  }
}

/** Maior win rate de cada coluna (só vale quando há com quem comparar). */
function columnBest(recs: Recommendation[]): Partial<Record<PickSignalId, number>> {
  const out: Partial<Record<PickSignalId, number>> = {}
  for (const id of recs[0]?.signals.map((s) => s.id) ?? []) {
    const values = recs.map((r) => r.signals.find((s) => s.id === id)?.wr).filter((v): v is number => typeof v === 'number')
    if (values.length > 1) out[id] = Math.max(...values)
  }
  return out
}

/** Pool no Draft: a melhor escolha explicada e a comparação entre os campeões. */
export function PickBoard({ recs, draft }: { recs: Recommendation[]; draft: DraftState }) {
  const champs = useApp((s) => s.championsByKey)
  const [picked, setPicked] = useState<string | null>(null)
  const locked = draft.allies.find((a) => a.isMe && !a.hover)?.championKey
  const open = recs.find((r) => r.championKey === picked) ?? recs.find((r) => r.championKey === locked) ?? recs[0]
  const best = columnBest(recs)
  const names = labels(draft, open.signals, (k) => champs[k]?.name)

  return (
    <>
      <PickHero rec={open} place={recs.indexOf(open)} locked={open.championKey === locked} best={best} names={names} />
      {recs.length > 1 && (
        <div className="rounded-lg border border-border bg-surface px-2 pb-1.5 pt-2.5">
          <div className="mb-2 flex items-center px-1 text-[11px]">
            <span className="font-semibold uppercase tracking-[0.1em] text-muted">Comparar</span>
            <span className="ml-auto flex items-center gap-1 text-muted">
              <Crown size={11} className="text-gold" /> melhor da coluna
            </span>
          </div>
          <div className="grid gap-x-1" style={{ gridTemplateColumns: `46px repeat(${open.signals.length}, minmax(0, 1fr)) 28px` }}>
            <span />
            {open.signals.map((s) => (
              <div key={s.id} className="flex flex-col items-center gap-1 pb-1.5" title={names[s.id].text}>
                <Faces signal={s} size={24} />
                <span className="whitespace-nowrap text-[8.5px] text-muted xl:text-[9.5px]">{names[s.id].short}</span>
              </div>
            ))}
            <span className="self-end pb-1.5 text-center text-[9.5px] text-muted">Nota</span>
          </div>
          {recs.map((r) => (
            <PickRow key={r.championKey} rec={r} active={r === open} best={best} onClick={() => setPicked(r.championKey)} />
          ))}
        </div>
      )}
    </>
  )
}

/** Rostos do que está sendo comparado: um campeão ou o time em miniatura. */
function Faces({ signal, size }: { signal: PickSignal; size: number }) {
  const champs = useApp((s) => s.championsByKey)
  if (!signal.keys.length) {
    return (
      <span className="grid shrink-0 place-items-center rounded-md border border-dashed border-border text-[11px] text-muted" style={{ width: size, height: size }}>
        ?
      </span>
    )
  }
  if (signal.id !== 'allies' && signal.id !== 'enemies') return <ChampionIcon champion={champs[signal.keys[0]]} size={size} />
  return (
    <span className="flex shrink-0 items-center" style={{ height: size }}>
      {signal.keys.map((k, i) => (
        <span key={k} className="overflow-hidden rounded-full ring-1 ring-base" style={{ marginLeft: i ? -7 : 0 }}>
          <ChampionIcon champion={champs[k]} size={Math.round(size * 0.68)} />
        </span>
      ))}
    </span>
  )
}

function PickHero({ rec, place, locked, best, names }: { rec: Recommendation; place: number; locked: boolean; best: Partial<Record<PickSignalId, number>>; names: Labels }) {
  const champ = useApp((s) => s.championsByKey[rec.championKey])
  const wins = rec.signals.filter((s) => s.wr !== null && s.wr === best[s.id])
  // Os números já dizem quem é bom contra quem; aqui ficam só os motivos que eles não mostram.
  const extra = rec.reasons.filter((r) => !/^(Bom vs|Sofre vs|Forte sinergia)/.test(r))
  return (
    <div className={`rounded-lg border px-3 pb-1.5 pt-2.5 ${place === 0 ? 'border-gold/60 bg-gold/[0.05]' : 'border-border bg-surface'}`}>
      <div className="flex items-center gap-3">
        <ChampionIcon champion={champ} size={44} />
        <div className="min-w-0 flex-1">
          <div className={`flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-[0.1em] ${place === 0 || locked ? 'text-gold' : 'text-muted'}`}>
            {place === 0 && <Crown size={12} />}
            {locked ? 'Sua escolha' : place === 0 ? 'Melhor escolha agora' : `${place + 1}ª opção`}
          </div>
          <div className="truncate text-[18px] font-semibold leading-tight">
            {champ?.name ?? rec.championKey}
            {rec.tier && <span className="ml-1.5 text-[11px] font-normal text-muted">T{rec.tier}</span>}
          </div>
        </div>
        <div className="self-start text-center" title="Nota geral (0-100)">
          <div className="rounded-md bg-gold px-2 py-0.5 text-[16px] font-bold tabular-nums text-base">{rec.score}</div>
          <div className="mt-0.5 text-[9.5px] text-muted">nota</div>
        </div>
      </div>
      {(wins.length > 0 || extra.length > 0) && (
        <div className="mt-2 flex flex-wrap gap-1">
          {wins.length > 1 && wins.length === rec.signals.filter((s) => s.wr !== null).length ? (
            <Badge tone="gold">Melhor em tudo</Badge>
          ) : (
            wins.slice(0, 2).map((s) => (
              <Badge key={s.id} tone="gold">
                {names[s.id].text.replace(/^(Com|Contra)/, (w) => `Melhor ${w.toLowerCase()}`)}
              </Badge>
            ))
          )}
          {extra.map((r) => (
            <Badge key={r} tone={r.startsWith('Aguardando') || r.startsWith('Pouco') ? 'neutral' : 'gold'}>
              {r}
            </Badge>
          ))}
        </div>
      )}
      <div className="mt-2">
        {rec.signals.map((s) => {
          const t = tone(s)
          return (
            <div key={s.id} className="grid grid-cols-[62px_1fr_auto_50px] items-center gap-2 border-t border-border/70 py-1 text-[12.5px]" title={s.games ? `${s.games.toLocaleString('pt-BR')} jogos` : undefined}>
              <span className="flex justify-center">
                <Faces signal={s} size={24} />
              </span>
              <span className="truncate">
                {names[s.id].text}
                {names[s.id].role && <span className="ml-1.5 text-[10.5px] text-muted">{names[s.id].role}</span>}
              </span>
              <span className={`whitespace-nowrap text-right text-[12px] ${TEXT[t]}`}>{s.wr === null && s.keys.length ? 'sem dados' : WORD[t]}</span>
              <span className={`text-right font-semibold tabular-nums ${TEXT[t]}`}>{s.wr !== null ? pct(s.wr) : '—'}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function PickRow({ rec, active, best, onClick }: { rec: Recommendation; active: boolean; best: Partial<Record<PickSignalId, number>>; onClick: () => void }) {
  const champ = useApp((s) => s.championsByKey[rec.championKey])
  return (
    <button
      data-pool-row
      onClick={onClick}
      title={`Ver ${champ?.name ?? ''}`}
      className={`grid w-full items-center gap-x-1 rounded-md border-t border-border/70 py-0.5 ${active ? 'bg-gold/10' : 'hover:bg-surface-2'}`}
      style={{ gridTemplateColumns: `46px repeat(${rec.signals.length}, minmax(0, 1fr)) 28px` }}
    >
      <span className="flex flex-col items-center">
        <ChampionIcon champion={champ} size={24} />
        <span className="max-w-[46px] truncate text-[9.5px] leading-[12px] text-muted">{champ?.name}</span>
      </span>
      {rec.signals.map((s) => {
        const top = s.wr !== null && s.wr === best[s.id]
        return (
          <span key={s.id} className={`relative rounded-md py-1 text-center text-[12px] font-semibold tabular-nums ${TEXT[tone(s)]} ${top ? 'bg-surface-2 ring-1 ring-gold/60' : ''}`}>
            {top && <Crown size={11} className="absolute -top-1.5 left-1/2 -translate-x-1/2 fill-gold text-gold" />}
            {s.wr !== null ? s.wr.toFixed(1).replace('.', ',') : '—'}
          </span>
        )
      })}
      <span className={`text-center text-[13px] font-bold tabular-nums ${active ? 'text-gold' : 'text-text'}`}>{rec.score}</span>
    </button>
  )
}
