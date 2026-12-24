import { create } from 'zustand'
import type {
  ChampionBuilds,
  ChampionSummary,
  DataStatus,
  DraftState,
  Lane,
  LcuStatus,
  PersonalStats,
  MatchRecord,
  PoolEntry,
  Settings,
  StaticData,
  StoreData,
  Tier,
} from '../../shared/types'

export type Screen = 'hub' | 'draft' | 'history' | 'notes' | 'champion' | 'settings'
export type SettingsTopic = 'shortcuts' | 'overlay' | 'blocks' | 'goals' | 'client' | 'stats' | 'data' | 'system'

interface AppState {
  ready: boolean
  screen: Screen
  data: StoreData | null
  champions: ChampionSummary[]
  championsByKey: Record<string, ChampionSummary>
  lcu: LcuStatus | null
  dataStatus: DataStatus | null
  personal: PersonalStats
  draft: DraftState | null
  poolRef: Record<string, { lane: Lane; wr: number; games: number }>
  builds: ChampionBuilds | null
  selectedPlayer: number
  staticData: StaticData | null
  inGame: boolean
  /** Última partida registrada agora há pouco (para o resumo pós-jogo). */
  lastMatch: MatchRecord | null
  /** Página do campeão aberta (Hub). */
  champPage: { key: string; lane: Lane | null; from: Screen } | null

  init(): Promise<void>
  setScreen(s: Screen): void
  settingsTopic: SettingsTopic
  setSettingsTopic(t: SettingsTopic): void
  openSettings(t?: SettingsTopic): void
  openChampion(key: string, lane?: Lane | null): void
  closeChampion(): void
  upsertEntry(entry: PoolEntry): Promise<void>
  removeEntry(championKey: string): Promise<void>
  moveEntry(championKey: string, tier: Tier, beforeKey?: string): Promise<void>
  updateSettings(patch: Partial<Settings>): Promise<void>
  refreshData(): Promise<void>
  loadPersonalStats(): Promise<void>
  loadPoolRef(): Promise<void>
  setNote(key: string, text: string): Promise<void>
  selectPlayer(index: number): Promise<void>
  loadStatic(): Promise<void>
}

const api = () => window.companion

function indexChampions(list: ChampionSummary[]): Record<string, ChampionSummary> {
  return Object.fromEntries(list.map((c) => [c.key, c]))
}

export const useApp = create<AppState>((set, get) => ({
  ready: false,
  screen: 'hub',
  data: null,
  champions: [],
  championsByKey: {},
  lcu: null,
  dataStatus: null,
  personal: {},
  draft: null,
  poolRef: {},
  builds: null,
  selectedPlayer: 0,
  staticData: null,
  inGame: false,
  lastMatch: null,
  champPage: null,

  async init() {
    const [data, lcu, dataStatus, champions, draft] = await Promise.all([
      api().store.get(),
      api().lcu.getStatus(),
      api().data.getStatus(),
      api().data.getChampions(),
      api().draft.getState(),
    ])
    set({ data, lcu, dataStatus, champions, championsByKey: indexChampions(champions), draft, ready: true })
    if (draft?.active) set({ screen: 'draft' })

    // Troca de tela automática conforme a fase: Seleção de Campeões -> Draft; saiu dela -> Hub.
    api().draft.onState((d) => {
      const prev = get().draft
      set({ draft: d })
      if (d?.active && !prev?.active) set({ screen: 'draft' })
      if (!d && prev?.active && !prev.demo && get().screen === 'draft') set({ screen: 'hub' })
    })
    void get().loadPoolRef()

    // Builds dos Monos do campeão em foco.
    const syncBuilds = async (b: ChampionBuilds | null) => {
      const prevKey = get().builds?.championKey
      set({ builds: b, selectedPlayer: await api().draft.getSelectedPlayer() })
      if (b && b.championKey !== prevKey) void get().loadStatic()
    }
    void api().draft.getBuilds().then(syncBuilds)
    api().draft.onBuilds((b) => void syncBuilds(b))
    void get().loadStatic()

    // Favoritas, histórico, perfis e configurações mudam também pelo overlay.
    api().store.onChange((d) => set({ data: d }))
    api().overlay.onMatchEnded((rec) => set({ lastMatch: rec, screen: 'history' }))

    api().lcu.onStatus((s) => {
      const wasConnected = get().lcu?.connected
      set({ lcu: s })
      if (s.connected && !wasConnected) void get().loadPersonalStats()
      // Ao fim de uma partida, atualiza o WR pessoal.
      if (s.phase === 'EndOfGame') void get().loadPersonalStats()
    })
    api().data.onStatus(async (s) => {
      const prevVersion = get().dataStatus?.version
      set({ dataStatus: s })
      if (s.version && (s.version !== prevVersion || get().champions.length === 0)) {
        const list = await api().data.getChampions()
        set({ champions: list, championsByKey: indexChampions(list) })
        void get().loadPoolRef()
        void get().loadStatic()
      }
    })
    if (lcu.connected) void get().loadPersonalStats()
  },

  setScreen(screen) {
    set({ screen })
  },

  settingsTopic: 'shortcuts',
  setSettingsTopic(settingsTopic) {
    set({ settingsTopic })
  },
  openSettings(t) {
    set({ screen: 'settings', ...(t ? { settingsTopic: t } : {}) })
  },

  openChampion(key, lane = null) {
    const from = get().screen === 'champion' ? (get().champPage?.from ?? 'hub') : get().screen
    set({ champPage: { key, lane, from }, screen: 'champion' })
  },

  closeChampion() {
    set({ screen: get().champPage?.from ?? 'hub', champPage: null })
  },

  async upsertEntry(entry) {
    const data = get().data
    if (!data) return
    const exists = data.pool.some((e) => e.championKey === entry.championKey)
    const pool = exists ? data.pool.map((e) => (e.championKey === entry.championKey ? entry : e)) : [...data.pool, entry]
    set({ data: { ...data, pool } })
    await api().store.setPool(pool)
    if (!exists) void get().loadPoolRef()
  },

  async removeEntry(championKey) {
    const data = get().data
    if (!data) return
    const pool = data.pool.filter((e) => e.championKey !== championKey)
    set({ data: { ...data, pool } })
    await api().store.setPool(pool)
  },

  /** Move um campeão para outro tier (e opcionalmente para antes de outro card). */
  async moveEntry(championKey, tier, beforeKey) {
    const data = get().data
    if (!data) return
    const pool = reorderPool(data.pool, championKey, tier, beforeKey)
    set({ data: { ...data, pool } })
    await api().store.setPool(pool)
  },

  async updateSettings(patch) {
    const data = get().data
    if (!data) return
    set({ data: { ...data, settings: { ...data.settings, ...patch } } })
    const settings = await api().store.setSettings(patch)
    set({ data: { ...get().data!, settings } })
    if (patch.statsTier) void get().loadPoolRef()
  },

  async setNote(key, text) {
    const data = get().data
    if (!data) return
    const matchupNotes = { ...data.matchupNotes }
    if (text.trim()) matchupNotes[key] = text
    else delete matchupNotes[key]
    set({ data: { ...data, matchupNotes } })
    await api().store.setNote(key, text)
  },

  async selectPlayer(index) {
    set({ selectedPlayer: index })
    await api().draft.selectPlayer(index)
    set({ selectedPlayer: await api().draft.getSelectedPlayer() })
  },

  async loadStatic() {
    try {
      const sd = await api().data.getStatic()
      if (sd) set({ staticData: sd })
    } catch {
      // ainda sem dados do patch
    }
  },

  async loadPoolRef() {
    try {
      set({ poolRef: await api().stats.getPoolReference() })
    } catch {
      // sem estatísticas: o card mostra "—"
    }
  },

  async refreshData() {
    await api().data.refresh()
  },

  async loadPersonalStats() {
    try {
      set({ personal: await api().lcu.getPersonalStats() })
    } catch {
      // sem histórico disponível: mantém o que havia
    }
  },
}))

export function reorderPool(pool: PoolEntry[], championKey: string, tier: Tier, beforeKey?: string): PoolEntry[] {
  const entry = pool.find((e) => e.championKey === championKey)
  if (!entry || championKey === beforeKey) return pool
  const rest = pool.filter((e) => e.championKey !== championKey)
  const moved = { ...entry, tier }
  const idx = beforeKey ? rest.findIndex((e) => e.championKey === beforeKey) : -1
  if (idx === -1) return [...rest, moved]
  return [...rest.slice(0, idx), moved, ...rest.slice(idx)]
}
