import { useEffect } from 'react'
import { AdminBanner } from './components/AdminBanner'
import { TopBar } from './components/TopBar'
import { HubScreen } from './screens/HubScreen'
import { DraftScreen } from './screens/DraftScreen'
import { HistoryScreen } from './screens/HistoryScreen'
import { NotesScreen } from './screens/NotesScreen'
import { ChampionsScreen } from './screens/ChampionsScreen'
import { ChampionScreen } from './screens/ChampionScreen'
import { SettingsScreen } from './screens/SettingsScreen'
import { useApp } from './store/appStore'

export function App() {
  const { ready, screen, init } = useApp()

  useEffect(() => {
    void init()
  }, [init])

  return (
    <div className="flex h-full flex-col">
      <TopBar />
      <AdminBanner />
      <main className="min-h-0 flex-1">
        {!ready ? (
          <div className="grid h-full place-items-center text-sm text-muted">Carregando…</div>
        ) : screen === 'hub' ? (
          <HubScreen />
        ) : screen === 'draft' ? (
          <DraftScreen />
        ) : screen === 'history' ? (
          <HistoryScreen />
        ) : screen === 'champions' ? (
          <ChampionsScreen />
        ) : screen === 'champion' ? (
          <ChampionScreen />
        ) : screen === 'settings' ? (
          <SettingsScreen />
        ) : (
          <NotesScreen />
        )}
      </main>
    </div>
  )
}
