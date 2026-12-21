import { useEffect } from 'react'
import { TopBar } from './components/TopBar'
import { HubScreen } from './screens/HubScreen'
import { PlaceholderScreen } from './screens/PlaceholderScreen'
import { useApp } from './store/appStore'

export function App() {
  const { ready, screen, init } = useApp()

  useEffect(() => {
    void init()
  }, [init])

  return (
    <div className="flex h-full flex-col">
      <TopBar />
      <main className="min-h-0 flex-1">
        {!ready ? (
          <div className="grid h-full place-items-center text-sm text-muted">Carregando…</div>
        ) : screen === 'hub' ? (
          <HubScreen />
        ) : screen === 'draft' ? (
          <PlaceholderScreen
            title="Tela de Draft"
            text="Chega na Fase 2: leitura ao vivo da Seleção de Campeões, troca de Flex, motor de recomendação e classificação de matchups."
          />
        ) : (
          <PlaceholderScreen title="Notas de Matchup" text="As notas por matchup chegam junto com a Tela de Draft e o Overlay." />
        )}
      </main>
    </div>
  )
}
