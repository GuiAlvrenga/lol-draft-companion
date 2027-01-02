import { Ban, Handshake, Lightbulb, Swords } from 'lucide-react'
import type { BotLaneAnalysis, BotLaneLine, BotLanePick, ChampionSummary } from '../../shared/types'
import { useApp } from '../store/appStore'
import { ChampionIcon } from './ui'

const pct = (n: number) => `${n.toFixed(1).replace('.', ',')}%`

function tone(wr: number, inverted = false): 'pos' | 'neg' | 'even' {
  const d = inverted ? 50 - wr : wr - 50
  if (d >= 0.5) return 'pos'
  if (d <= -0.5) return 'neg'
  return 'even'
}

const TEXT = { pos: 'text-positive', neg: 'text-negative', even: 'text-gold' }
const BAR = { pos: 'bg-positive', neg: 'bg-negative', even: 'bg-gold' }

function lineLabel(l: BotLaneLine, role: BotLaneAnalysis['role']): string {
  if (l.id === 'vsAdc') return 'Você contra o ADC'
  if (l.id === 'vsSup') return 'Você contra o suporte'
  if (l.id === 'duo') return role === 'BOTTOM' ? 'Você + seu suporte' : 'Você + seu ADC'
  return 'A dupla deles junta'
}

/** Barra centrada em 50%: cada ponto de WR anda 8% da barra. */
function barWidth(wr: number): number {
  return Math.max(4, Math.min(100, 50 + (wr - 50) * 8))
}

function Duo({ a, b, meKey, champs, size = 42 }: { size?: number; a: string | null; b: string | null; meKey?: string; champs: Record<string, ChampionSummary> }) {
  const labels = ['ADC', 'Suporte']
  return (
    <div className="flex gap-1.5">
      {[a, b].map((k, i) => (
        <div key={i} className="flex w-[52px] flex-col items-center">
          {k ? <ChampionIcon champion={champs[k]} size={size} /> : <div style={{ width: size, height: size }} className="flex items-center justify-center rounded-md border border-dashed border-border text-[16px] text-muted">?</div>}
          <span className="mt-1 max-w-[52px] truncate text-[10.5px] text-muted">{k ? (k === meKey ? 'Você' : (champs[k]?.name ?? labels[i])) : labels[i]}</span>
        </div>
      ))}
    </div>
  )
}

function PickList({ title, hint, icon, picks, bad, champs }: { title: string; hint: string; icon: React.ReactNode; picks: BotLanePick[]; bad?: boolean; champs: Record<string, ChampionSummary> }) {
  if (!picks.length) return null
  return (
    <div>
      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-gold">
        {icon} {title}
      </div>
      <p className="mb-1.5 mt-0.5 text-[11px] text-muted">{hint}</p>
      <div className="space-y-1">
        {picks.map((p) => (
          <div key={p.championKey} className="flex items-center gap-2 rounded-lg bg-surface-2/70 px-2 py-1.5 text-[12.5px]" title={`${p.games.toLocaleString('pt-BR')} jogos`}>
            <ChampionIcon champion={champs[p.championKey]} size={24} />
            <span className="truncate">{champs[p.championKey]?.name ?? '?'}</span>
            <span className={`ml-auto font-semibold tabular-nums ${bad ? 'text-negative' : 'text-positive'}`}>{pct(p.wr)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Análise 2v2 da rota de baixo (Draft), para quem joga de ADC ou suporte. */
export function BotLaneCard({ bot, slim = false }: { bot: BotLaneAnalysis; /** Coluna do Draft travado: sem barras, para caber sem rolar. */ slim?: boolean }) {
  const champs = useApp((s) => s.championsByKey)
  const adcRole = bot.role === 'BOTTOM'
  const allyAdc = adcRole ? bot.me : bot.partner
  const allySup = adcRole ? bot.partner : bot.me
  const scoreTone = bot.score === null ? 'even' : tone(bot.score)
  const verdict =
    bot.score === null ? 'Esperando os picks' : scoreTone === 'pos' ? 'Bot a seu favor' : scoreTone === 'neg' ? 'Bot contra você' : 'Bot equilibrado'
  const showPicks = bot.bestPartners.length > 0 || bot.threats.length > 0

  if (slim) {
    const row = (title: string, picks: BotLanePick[], bad?: boolean) => picks.length > 0 && (
      <div className="flex items-center gap-2 border-t border-border py-1.5 text-[12px]">
        <span className="min-w-0 flex-1 leading-tight text-muted">{title}</span>
        {picks.slice(0, 3).map((p) => (
          <span key={p.championKey} title={champs[p.championKey]?.name} className="flex shrink-0 items-center gap-1">
            <ChampionIcon champion={champs[p.championKey]} size={22} />
            <b className={`text-[11.5px] tabular-nums ${bad ? 'text-negative' : 'text-positive'}`}>{Math.round(p.wr)}%</b>
          </span>
        ))}
      </div>
    )
    return (
      <div className="@container rounded-xl border border-border bg-surface/60 p-3">
        <div className="mb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-gold">
          <Swords size={13} /> Bot lane 2v2
          <span className="ml-auto font-normal normal-case tracking-normal text-muted">Lolalytics</span>
        </div>
        <div className="mb-1.5 flex items-center justify-between rounded-lg bg-surface-2/70 px-1.5 py-1.5">
          <Duo a={allyAdc} b={allySup} meKey={bot.me} champs={champs} size={34} />
          <div className="text-center leading-tight">
            <div className={`text-[20px] font-bold tabular-nums ${TEXT[scoreTone]}`}>{bot.score !== null ? pct(bot.score) : '—'}</div>
            <div className={`text-[11px] ${bot.score === null ? 'text-muted' : TEXT[scoreTone]}`}>{verdict}</div>
          </div>
          <Duo a={bot.enemyAdc} b={bot.enemySup} champs={champs} size={34} />
        </div>
        {bot.lines.map((l, i) => (
          <div key={l.id} title={`${l.games.toLocaleString('pt-BR')} jogos`} className={`flex items-center gap-1.5 py-1 text-[12.5px] ${i ? 'border-t border-border' : ''}`}>
            <ChampionIcon champion={champs[l.keys[0]]} size={20} />
            <span className="w-3.5 text-center text-[10px] text-muted">{l.id === 'vsAdc' || l.id === 'vsSup' ? 'vs' : '+'}</span>
            <ChampionIcon champion={champs[l.keys[1]]} size={20} />
            <span className="ml-1.5 min-w-0 flex-1 truncate">{lineLabel(l, bot.role)}</span>
            <b className={`tabular-nums ${TEXT[tone(l.wr, l.id === 'theirDuo')]}`}>{pct(l.wr)}</b>
          </div>
        ))}
        {!bot.lines.length && <p className="text-[12px] text-muted">Os números aparecem quando a dupla inimiga e o seu parceiro escolherem.</p>}
        {row(adcRole ? 'Melhores suportes com você' : 'Melhores ADCs com você', bot.bestPartners)}
        {row(adcRole ? 'Suportes que mais te atrapalham' : 'ADCs que mais te atrapalham', bot.threats, true)}
        {bot.tip && <p className="mt-1 flex gap-1.5 border-t border-border pt-1.5 text-[12.5px] leading-snug"><Lightbulb size={13} className="mt-0.5 shrink-0 text-gold" /> {bot.tip}</p>}
      </div>
    )
  }

  return (
    <div className="@container rounded-xl border border-border bg-surface/60 p-4">
      <div className="mb-3 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-gold">
        <Swords size={13} /> Bot lane 2v2
        <span className="ml-auto font-normal normal-case tracking-normal text-muted">Lolalytics</span>
      </div>

      {/* O card também aparece na coluna estreita do Draft travado: as listas só ficam ao lado quando cabem. */}
      <div className={`grid grid-cols-1 gap-4 ${showPicks ? '@[600px]:grid-cols-[1fr_230px]' : ''}`}>
        <div className="min-w-0">
          <div className="mb-2 flex items-center justify-between rounded-xl bg-surface-2/70 px-1 py-2.5 @[360px]:px-3">
            <Duo a={allyAdc} b={allySup} meKey={bot.me} champs={champs} />
            <div className="text-center">
              <div className={`text-[20px] font-bold @[360px]:text-[26px] tabular-nums ${TEXT[scoreTone]}`}>{bot.score !== null ? pct(bot.score) : '—'}</div>
              <div className={`text-[10.5px] @[360px]:text-[11.5px] ${bot.score === null ? 'text-muted' : TEXT[scoreTone]}`}>{verdict}</div>
            </div>
            <Duo a={bot.enemyAdc} b={bot.enemySup} champs={champs} />
          </div>

          {bot.lines.map((l) => {
            const t = tone(l.wr, l.id === 'theirDuo')
            return (
              <div key={l.id} title={`${l.games.toLocaleString('pt-BR')} jogos`} className="grid grid-cols-[64px_1fr_54px] items-center gap-2.5 @[360px]:grid-cols-[64px_1fr_54px_86px] border-t border-border py-2 text-[12.5px]">
                <div className="flex items-center gap-1">
                  <ChampionIcon champion={champs[l.keys[0]]} size={24} />
                  <span className="text-[10px] text-muted">{l.id === 'vsAdc' || l.id === 'vsSup' ? 'vs' : '+'}</span>
                  <ChampionIcon champion={champs[l.keys[1]]} size={24} />
                </div>
                <div className="min-w-0">
                  <div className="truncate">{lineLabel(l, bot.role)}</div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded bg-surface-2">
                    <div className={`h-full rounded ${BAR[t]}`} style={{ width: `${barWidth(l.id === 'theirDuo' ? 100 - l.wr : l.wr)}%` }} />
                  </div>
                </div>
                <div className={`text-right font-semibold tabular-nums ${TEXT[t]}`}>{pct(l.wr)}</div>
                <div className="hidden text-right text-[11px] tabular-nums text-muted @[360px]:block">{l.games.toLocaleString('pt-BR')} jogos</div>
              </div>
            )
          })}
          {!bot.lines.length && <p className="border-t border-border pt-2 text-[12px] text-muted">Os números aparecem quando a dupla inimiga e o seu parceiro escolherem.</p>}

          {bot.tip && (
            <p className="mt-2 flex gap-2 rounded-lg border border-gold/25 bg-gold/[0.06] px-3 py-2 text-[12.5px] leading-relaxed">
              <Lightbulb size={14} className="mt-0.5 shrink-0 text-gold" /> {bot.tip}
            </p>
          )}
          {bot.lines.length > 1 && <p className="mt-1.5 text-[10.5px] text-muted">A nota junta as linhas acima (média das diferenças para 50%). É uma estimativa.</p>}
        </div>

        {showPicks && (
          <div className="space-y-3 border-t border-border pt-3 @[600px]:border-l @[600px]:border-t-0 @[600px]:pl-4 @[600px]:pt-0">
            <PickList
              title={adcRole ? 'Melhores suportes com você' : 'Melhores ADCs com você'}
              hint={adcRole ? 'Para sugerir ao seu suporte.' : 'Para sugerir ao seu ADC.'}
              icon={<Handshake size={12} />}
              picks={bot.bestPartners}
              champs={champs}
            />
            <PickList
              title={adcRole ? 'Suportes que mais te atrapalham' : 'ADCs que mais te atrapalham'}
              hint="Bons para banir."
              icon={<Ban size={12} />}
              picks={bot.threats}
              bad
              champs={champs}
            />
          </div>
        )}
      </div>
    </div>
  )
}
