import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { PatchChange, PatchEntry, PatchReport } from '../../shared/types'
import { useApp } from '../store/appStore'

const TONE = { buff: 'text-positive', nerf: 'text-negative', neutral: 'text-text' }

/** O que mudou no patch, só para os seus campeões e os seus itens. */
export function PatchTile() {
  const version = useApp((s) => s.dataStatus?.version ?? null)
  const poolKeys = useApp((s) => (s.data?.pool ?? []).map((e) => e.championKey).sort().join(','))
  const [report, setReport] = useState<PatchReport | null>(null)
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)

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

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (!report) return null
  const all = [...report.champions.map((e) => ({ ...e, src: `champion/${e.image}` })), ...report.items.map((e) => ({ ...e, src: `item/${e.image}` }))]
  const text = !all.length ? 'Nada mudou para você' : all.length === 1 ? `${all[0].name} mudou` : `${all[0].name} e mais ${all.length - 1} ${all.length === 2 ? 'mudou' : 'mudaram'}`
  return (
    <div ref={box} className="relative">
      <button type="button" aria-expanded={open} disabled={!all.length} onClick={() => setOpen(!open)} className="flex w-full items-center gap-2.5 rounded-[11px] border border-border bg-base/85 px-3 py-2 text-left enabled:hover:border-gold/50">
        {all[0] && <img src={`dd://cdn/${report.version}/img/${all[0].src}`} alt="" draggable={false} className="h-[34px] w-[34px] rounded-md" />}
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block text-[11.5px] font-semibold uppercase tracking-[0.08em] text-text/75">Patch {report.label}</span>
          <span className="block truncate text-[13.5px]" title={all.map((e) => e.name).join(', ')}>{text}</span>
        </span>
        {all.length > 0 && <span className="text-[13px] text-gold">{open ? 'fechar' : 'ver'}</span>}
      </button>
      {open && (
        <div role="dialog" aria-label={`O que mudou no patch ${report.label}`} className="absolute right-0 top-full z-20 mt-2 max-h-[380px] w-[540px] overflow-y-auto rounded-xl border border-border bg-base p-4 shadow-2xl">
          <div className="mb-3 flex items-center justify-between text-[14px] font-semibold">
            O que mudou para você no patch {report.label}
            <button type="button" aria-label="Fechar" onClick={() => setOpen(false)} className="text-muted hover:text-text"><X size={16} /></button>
          </div>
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
