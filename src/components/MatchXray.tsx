import { Loader2, Play } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { MatchDetail, MatchRecord, ReplayStatus } from '../../shared/types'
import { clock } from '../lib/format'
import { useApp } from '../store/appStore'
import { GoldChart } from './GoldChart'
import { ChampionIcon } from './ui'

/** Ouro minuto a minuto e as suas mortes, com atalho para o replay. */
export function MatchXray({ rec }: { rec: MatchRecord }) {
  const champs = useApp((s) => s.championsByKey)
  const connected = useApp((s) => s.lcu?.connected ?? false)
  const [detail, setDetail] = useState<MatchDetail | null | undefined>(undefined)
  const { gameId, championKey, enemyKey, win } = rec

  useEffect(() => {
    if (!gameId) return
    let live = true
    setDetail(undefined)
    void window.companion.match
      .getDetail({ gameId, championKey, enemyKey, win })
      .catch(() => null)
      .then((d) => live && setDetail(d))
    return () => {
      live = false
    }
  }, [gameId, championKey, enemyKey, win, connected])

  if (!gameId || !detail) {
    const text = !gameId
      ? 'O ouro minuto a minuto e as mortes aparecem uns minutos depois da partida, com o cliente do LoL aberto.'
      : detail === undefined
        ? 'Lendo a partida no cliente do LoL…'
        : connected
          ? 'O cliente do LoL não tem o minuto a minuto desta partida.'
          : 'Abra o cliente do LoL para ver o ouro minuto a minuto e as mortes desta partida.'
    return <p className="mt-4 rounded-lg border border-dashed border-border px-3 py-2.5 text-[12px] text-muted">{text}</p>
  }
  return (
    <div className="mt-4 space-y-3">
      <div className="rounded-lg border border-border bg-surface/60 p-3">
        <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Ouro minuto a minuto</h4>
        <GoldChart detail={detail} myName={champs[championKey]?.name ?? 'Você'} enemyName={enemyKey ? (champs[enemyKey]?.name ?? 'Oponente') : null} />
      </div>
      {detail.deaths.length > 0 && <Deaths detail={detail} connected={connected} />}
    </div>
  )
}

function Deaths({ detail, connected }: { detail: MatchDetail; connected: boolean }) {
  const champs = useApp((s) => s.championsByKey)
  const [status, setStatus] = useState<ReplayStatus | null>(null)
  const [enabled, setEnabled] = useState<boolean | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const busy = status?.step === 'preparing' || status?.step === 'loading'

  useEffect(() => {
    void window.companion.match.replayApiEnabled().then(setEnabled)
    return window.companion.match.onReplay(setStatus)
  }, [])

  const enable = async () => {
    const r = await window.companion.match.enableReplayApi()
    setNote(r.ok ? 'Ativado. Vale a partir do próximo replay que você abrir.' : r.error)
    if (r.ok) setEnabled(true)
  }

  return (
    <div className="rounded-lg border border-border bg-surface/60 p-3">
      <div className="mb-2 flex items-baseline gap-3">
        <h4 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Rever suas mortes</h4>
        <span className="text-[11.5px] text-muted">Clique em uma: o replay abre 20 segundos antes.</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {detail.deaths.map((d) => (
          <button
            key={d.t}
            type="button"
            disabled={!connected || busy}
            title={connected ? 'Abrir o replay neste momento' : 'Abra o cliente do LoL para ver o replay'}
            onClick={() => void window.companion.match.openReplay(detail.gameId, d.t)}
            className="flex items-center gap-2 rounded-lg border border-border bg-base/40 px-2.5 py-1.5 text-left text-[12.5px] hover:border-gold/50 disabled:opacity-50"
          >
            <Play size={12} className="text-gold" />
            <b className="tabular-nums">{clock(d.t)}</b>
            {d.killerKey ? (
              <>
                <ChampionIcon champion={champs[d.killerKey]} size={20} />
                <span>{champs[d.killerKey]?.name ?? 'Campeão'}</span>
              </>
            ) : (
              <span>Torre ou monstros</span>
            )}
            {d.helpers > 0 && <span className="text-muted">+{d.helpers}</span>}
          </button>
        ))}
      </div>
      {status?.message && status.gameId === detail.gameId && (
        <p className={`mt-2 flex items-center gap-1.5 text-[12px] ${status.step === 'error' ? 'text-negative' : status.step === 'done' ? 'text-positive' : 'text-gold'}`}>
          {busy && <Loader2 size={12} className="animate-spin" />} {status.message}
        </p>
      )}
      {enabled === false && (
        <div className="mt-2 flex items-center gap-3 rounded-md border border-gold/30 bg-gold/[0.05] px-2.5 py-1.5 text-[12px]">
          <span className="flex-1">
            Para o replay pular sozinho até a morte, ative a opção oficial da Riot (uma linha no <code>game.cfg</code>). Sem ela, o replay abre do começo e o app diz o minuto.
          </span>
          <button type="button" onClick={() => void enable()} className="rounded-md bg-gold px-3 py-1 font-semibold text-base hover:brightness-110">
            Ativar
          </button>
        </div>
      )}
      {note && <p className="mt-1.5 text-[11.5px] text-muted">{note}</p>}
    </div>
  )
}
