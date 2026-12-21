import { NotebookPen, Search, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ChampionIcon } from '../components/ui'
import { useApp } from '../store/appStore'

/** Notas de matchup salvas na tela de Draft (chave "meuCampeão:inimigo"). */
export function NotesScreen() {
  const { data, championsByKey, setNote } = useApp()
  const [query, setQuery] = useState('')
  const notes = useMemo(() => {
    const q = query.trim().toLowerCase()
    return Object.entries(data?.matchupNotes ?? {})
      .map(([key, text]) => {
        const [a, e] = key.split(':')
        return { key, text, ally: championsByKey[a], enemy: championsByKey[e] }
      })
      .filter((n) => !q || `${n.ally?.name} ${n.enemy?.name} ${n.text}`.toLowerCase().includes(q))
      .sort((x, y) => (x.ally?.name ?? '').localeCompare(y.ally?.name ?? ''))
  }, [data, championsByKey, query])

  return (
    <div className="h-full overflow-y-auto px-7 py-6">
      <div className="mb-5 flex items-center gap-3">
        <div>
          <h1 className="text-xl font-semibold">Notas de Matchup</h1>
          <p className="text-[12.5px] text-muted">Escreva durante o Draft; elas aparecem de novo sempre que a matchup se repetir.</p>
        </div>
        <div className="ml-auto flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-1.5">
          <Search size={14} className="text-muted" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar" className="w-48 bg-transparent text-[13px] outline-none" />
        </div>
      </div>

      {notes.length === 0 ? (
        <div className="grid place-items-center rounded-xl border border-dashed border-border py-16 text-center text-[13px] text-muted">
          <NotebookPen className="mb-3 text-gold" size={24} strokeWidth={1.5} />
          {query ? 'Nenhuma nota encontrada.' : 'Nenhuma nota ainda. Na tela de Draft, use o campo "Nota da Matchup".'}
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(340px,1fr))] gap-3">
          {notes.map((n) => (
            <NoteItem key={n.key} noteKey={n.key} text={n.text} ally={n.ally} enemy={n.enemy} onSave={setNote} />
          ))}
        </div>
      )}
    </div>
  )
}

function NoteItem({
  noteKey,
  text,
  ally,
  enemy,
  onSave,
}: {
  noteKey: string
  text: string
  ally: ReturnType<typeof useApp.getState>['champions'][number] | undefined
  enemy: ReturnType<typeof useApp.getState>['champions'][number] | undefined
  onSave: (key: string, text: string) => Promise<void>
}) {
  const [value, setValue] = useState(text)
  return (
    <div className="rounded-lg border border-border bg-surface p-3">
      <div className="mb-2 flex items-center gap-2">
        <ChampionIcon champion={ally} size={28} />
        <span className="text-[13px] font-semibold">{ally?.name ?? '?'}</span>
        <span className="text-[11px] text-muted">vs</span>
        <ChampionIcon champion={enemy} size={28} />
        <span className="text-[13px] font-semibold">{enemy?.name ?? '?'}</span>
        <button aria-label="Apagar nota" onClick={() => void onSave(noteKey, '')} className="ml-auto grid h-7 w-7 place-items-center rounded text-muted hover:bg-negative/10 hover:text-negative">
          <Trash2 size={14} />
        </button>
      </div>
      <textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={() => value !== text && void onSave(noteKey, value)}
        className="min-h-[70px] w-full resize-y rounded-md border border-border bg-base/50 p-2 text-[12.5px] leading-relaxed outline-none focus:border-gold/50"
      />
    </div>
  )
}
