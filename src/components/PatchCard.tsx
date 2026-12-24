import { ChevronDown, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { PatchChange, PatchEntry, PatchReport } from '../../shared/types'
import { useApp } from '../store/appStore'

const TONE = { buff: 'text-positive', nerf: 'text-negative', neutral: 'text-text' }

/** O que mudou no patch, só para os seus campeões e os seus itens. */
export function PatchCard() {
  const version = useApp((s) => s.dataStatus?.version ?? null)
  const poolKeys = useApp((s) => (s.data?.pool ?? []).map((e) => e.championKey).sort().join(','))
  const [report, setReport] = useState<PatchReport | null>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!version) return
    let live = true
    void window.companion.data
      .getPatchReport()
      .catch(() => null)
      .then((r) => live && setReport(r))
    return () => {
      live = false
    }
  }, [version, poolKeys])

  if (!report) return null
  const n = report.champions.length + report.items.length
  const names = [...report.champions, ...report.items].map((e) => e.name)
  return (
    <div className="mb-4 rounded-xl border border-border bg-surface/60">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center gap-2.5 px-5 py-3 text-left text-[13px]">
        <Sparkles size={15} className="shrink-0 text-gold" />
        <b className="shrink-0">Patch {report.label}</b>
        <span className="min-w-0 truncate text-muted">{n ? `mudou para você: ${names.join(', ')}` : 'nada mudou nos seus campeões e itens'}</span>
        <ChevronDown size={15} className={`ml-auto shrink-0 text-muted transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="border-t border-border px-5 py-3">
          <div className="grid grid-cols-2 gap-x-6 gap-y-3">
            {report.champions.map((e) => (
              <Entry key={e.key} e={e} src={`dd://cdn/${report.version}/img/champion/${e.image}`} />
            ))}
            {report.items.map((e) => (
              <Entry key={e.key} e={e} src={`dd://cdn/${report.version}/img/item/${e.image}`} />
            ))}
          </div>
          <p className="mt-3 text-[11.5px] text-muted">
            Comparado com o {report.previous}. Vem dos arquivos da Riot, que não trazem todos os números das habilidades.{' '}
            <a href="https://www.leagueoflegends.com/pt-br/news/tags/patch-notes/" target="_blank" rel="noreferrer" className="text-gold hover:brightness-125">
              Ver as notas completas
            </a>
          </p>
        </div>
      )}
    </div>
  )
}

function Entry({ e, src }: { e: PatchEntry; src: string }) {
  return (
    <div className="flex gap-2.5">
      <img src={src} alt="" className="h-8 w-8 rounded" />
      <div className="min-w-0 text-[12.5px]">
        <div className="font-semibold">{e.name}</div>
        {e.changes.map((c, i) => (
          <Change key={i} c={c} />
        ))}
      </div>
    </div>
  )
}

function Change({ c }: { c: PatchChange }) {
  return (
    <div className="text-[12px]">
      <span className="text-muted">{c.label}: </span>
      {c.before !== null && <span className={c.after === null ? 'line-through' : 'text-muted'}>{c.before}</span>}
      {c.before !== null && c.after !== null && <span className="text-muted"> para </span>}
      {c.after !== null && <b className={`font-semibold ${TONE[c.tone]}`}>{c.after}</b>}
      {c.tone !== 'neutral' && <span className={`ml-1.5 text-[11px] ${TONE[c.tone]}`}>{c.tone === 'buff' ? 'melhorou' : 'piorou'}</span>}
    </div>
  )
}
