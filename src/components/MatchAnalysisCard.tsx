import type { AnalysisPoint, MatchAnalysis } from '../../shared/analysis'

/** Resumo escrito da partida, com o que foi bem, o que melhorar e um foco para a próxima. */
export function MatchAnalysisCard({ a }: { a: MatchAnalysis }) {
  const cols = [
    { title: 'Foi bem', tone: 'text-positive', points: a.good },
    { title: 'Pode melhorar', tone: 'text-negative', points: a.bad },
    { title: 'Foco na próxima', tone: 'text-gold', points: a.focus ? [a.focus] : [] },
  ].filter((c) => c.points.length)
  return (
    <div className="mt-4">
      <p className="rounded-lg border border-gold/30 bg-base/40 px-3 py-2 text-[13px] leading-relaxed">
        <b className="text-gold">Resumo:</b> {a.summary}
      </p>
      {cols.length > 0 && (
        <div className="mt-3 grid grid-cols-3 gap-4">
          {cols.map((c) => (
            <div key={c.title}>
              <div className={`mb-1.5 text-[12px] font-semibold ${c.tone}`}>{c.title}</div>
              <ul className="space-y-1.5">
                {c.points.map((p: AnalysisPoint) => (
                  <li key={p.title} className="text-[12.5px] leading-snug">
                    {p.title}
                    <div className="text-[11.5px] text-muted">{p.detail}</div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
