import { Check } from 'lucide-react'
import { useApp } from '../store/appStore'
import { ChampionIcon, Toggle } from './ui'
import { ItemIcon, RuneIcon } from './build'

/** Campeões que jogam de mais de um jeito (ex.: Kayn): você escolhe e runas, loja e overlay acompanham. */
export function StylePicker() {
  const builds = useApp((s) => s.builds)
  const selected = useApp((s) => s.selectedPlayer)
  const champ = useApp((s) => (s.builds ? s.championsByKey[s.builds.championKey] : undefined))
  const remembered = useApp((s) => (s.builds ? s.data?.styles[s.builds.championKey] : undefined))
  const sd = useApp((s) => s.staticData)
  const styles = builds?.styles ?? []
  if (!builds || styles.length < 2) return null
  const current = styles.find((s) => s.playerId === builds.players[selected]?.id)
  const choose = window.companion.draft.chooseStyle

  return (
    <section>
      <div className="mb-2 flex items-center gap-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Estilo de {champ?.name ?? '…'}</h3>
        <div className={`ml-auto flex items-center gap-2 text-[12px] ${current ? '' : 'opacity-50'}`}>
          <span className="text-muted">{current ? 'Lembrar minha escolha' : 'Escolha um estilo para lembrar'}</span>
          <Toggle label="Lembrar minha escolha" checked={Boolean(current && remembered === current.id)} onChange={(v) => current && void choose(current.id, v)} />
        </div>
      </div>
      <div className={`grid gap-2.5 ${styles.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
        {styles.map((s) => {
          const build = builds.players.find((p) => p.id === s.playerId)?.build
          const on = current?.id === s.id
          const keystone = build?.runes?.selectedPerkIds[0]
          return (
            <button
              key={s.id}
              type="button"
              aria-pressed={on}
              onClick={() => void choose(s.id, Boolean(remembered))}
              className={`flex flex-col gap-2 rounded-xl border p-3 text-left transition ${on ? 'bg-surface' : 'border-border bg-surface/60 hover:border-gold/40'}`}
              style={on ? { borderColor: s.color } : undefined}
            >
              <div className="flex items-center gap-2.5">
                <ChampionIcon champion={champ} size={34} />
                <div className="min-w-0 flex-1 leading-tight">
                  <div className="flex items-center gap-1.5 text-[13.5px] font-semibold">
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: s.color }} />
                    <span className="truncate">{s.label}</span>
                  </div>
                  <div className="truncate text-[11.5px] text-muted">{s.sub}</div>
                </div>
                {on && (
                  <span className="flex shrink-0 items-center gap-1 rounded bg-gold px-1.5 py-0.5 text-[10.5px] font-semibold text-base">
                    <Check size={11} strokeWidth={3} /> Escolhido
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {keystone && <RuneIcon id={keystone} sd={sd} size={26} />}
                {build?.coreItems.slice(0, 3).map((id) => <ItemIcon key={id} id={id} sd={sd} size={26} />)}
                <span className="ml-auto text-right text-[11px] leading-tight tabular-nums text-muted">
                  <b className="text-text">{s.winRate.toLocaleString('pt-BR')}%</b> vitórias
                  <br />
                  <b className="text-text">{s.share}%</b> escolhem
                </span>
              </div>
              {s.hint && (
                <div className="text-[11.5px] leading-snug text-muted">
                  {s.recommended && <b className="text-gold">Melhor aqui: </b>}
                  {s.hint}
                </div>
              )}
            </button>
          )
        })}
      </div>
    </section>
  )
}
