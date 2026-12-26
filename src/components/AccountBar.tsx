import { Star } from 'lucide-react'
import type { Account } from '../../shared/types'
import { useApp } from '../store/appStore'

/** As suas contas: a principal conta no PDL e no calendário; clicar em outra mostra só ela. */
export function AccountBar({ accounts, mainId, viewId, games, onView }: { accounts: Account[]; mainId: string | null; viewId: string | null; games: (id: string) => number; onView: (id: string) => void }) {
  const version = useApp((s) => s.dataStatus?.version ?? null)
  if (!accounts.length) return null
  return (
    <section className="mb-4 rounded-xl border border-border bg-surface/60 p-4">
      <div className="mb-3 flex items-baseline gap-3">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Suas contas</h3>
        <p className="text-[12px] text-muted">
          {accounts.length > 1
            ? 'O calendário e o PDL mostram uma conta por vez, começando pela principal. A estrela troca a principal.'
            : 'Entre na sua outra conta uma vez com o app aberto e ela aparece aqui, separada desta.'}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {accounts.map((a) => {
          const main = a.id === mainId
          const on = a.id === viewId
          const n = games(a.id)
          return (
            <div key={a.id} className={`flex items-center rounded-lg border ${on ? 'border-gold bg-gold/[0.07]' : 'border-border bg-base/40 hover:border-gold/50'}`}>
              <button type="button" aria-pressed={on} title={`Ver o calendário e o PDL de ${a.name}`} onClick={() => onView(a.id)} className="flex items-center gap-2.5 py-2 pl-2.5 pr-2 text-left">
                {version ? (
                  <img src={`dd://cdn/${version}/img/profileicon/${a.icon}.png`} alt="" draggable={false} className={`h-9 w-9 rounded-full border-2 ${main ? 'border-gold' : 'border-border'}`} />
                ) : (
                  <span className="h-9 w-9 rounded-full bg-surface-2" />
                )}
                <span className="leading-tight">
                  <span className="block text-[13px] font-semibold">
                    {a.name}
                    <span className="font-normal text-muted">#{a.tag}</span>
                  </span>
                  <span className="text-[11.5px] text-muted">
                    <span className={main ? 'text-gold' : ''}>{main ? 'Principal' : 'Smurf'}</span> • {n} {n === 1 ? 'partida' : 'partidas'}
                  </span>
                </span>
              </button>
              <button
                type="button"
                disabled={main}
                aria-label={main ? `${a.name} é a principal` : `Tornar ${a.name} a principal`}
                title={main ? 'Esta é a principal' : 'Tornar esta a principal'}
                onClick={() => {
                  void window.companion.store.setMainAccount(a.id)
                  onView(a.id)
                }}
                className={`mr-1.5 rounded p-1.5 ${main ? 'text-gold' : 'text-muted hover:bg-gold/15 hover:text-gold'}`}
              >
                <Star size={15} fill={main ? 'currentColor' : 'none'} />
              </button>
            </div>
          )
        })}
      </div>
    </section>
  )
}
