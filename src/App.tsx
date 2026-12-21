import { useEffect } from 'react'
import { TopBar } from './components/TopBar'
import { HubScreen } from './screens/HubScreen'
import { DraftScreen } from './screens/DraftScreen'
import { NotesScreen } from './screens/NotesScreen'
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
          <DraftScreen />
        ) : (
          <NotesScreen />
        )}
      </main>
    </div>
  )
}
