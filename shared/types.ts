// Tipos compartilhados entre o processo principal (Electron) e a interface (React).

export type Lane = 'TOP' | 'JUNGLE' | 'MIDDLE' | 'BOTTOM' | 'UTILITY'

export const LANES: { id: Lane; label: string }[] = [
  { id: 'TOP', label: 'Top' },
  { id: 'JUNGLE', label: 'JG' },
  { id: 'MIDDLE', label: 'Mid' },
  { id: 'BOTTOM', label: 'ADC' },
  { id: 'UTILITY', label: 'Sup' },
]

export type Tier = 1 | 2 | 3

export const TIERS: { id: Tier; label: string; hint: string }[] = [
  { id: 1, label: 'Tier 1', hint: 'Main' },
  { id: 2, label: 'Tier 2', hint: 'Conforto' },
  { id: 3, label: 'Tier 3', hint: 'Situacional' },
]

/**
 * Condições do Tier 3 (Situacional). Usadas pelo motor de Draft (Fase 2)
 * para dar bônus forte quando a condição se cumpre.
 */
export type SituationalCondition =
  | 'VS_FULL_AD'
  | 'VS_FULL_AP'
  | 'VS_AP_DIVE'
  | 'VS_TANKS'
  | 'VS_HEAL'
  | 'TEAM_NEEDS_AP'
  | 'TEAM_NEEDS_AD'
  | 'TEAM_NEEDS_FRONTLINE'
  | 'TEAM_NEEDS_CC'

export const CONDITIONS: { id: SituationalCondition; label: string }[] = [
  { id: 'VS_FULL_AD', label: 'Vs Full AD' },
  { id: 'VS_FULL_AP', label: 'Vs Full AP' },
  { id: 'VS_AP_DIVE', label: 'Vs AP / Dive' },
  { id: 'VS_TANKS', label: 'Vs Tanques' },
  { id: 'VS_HEAL', label: 'Vs Cura Alta' },
  { id: 'TEAM_NEEDS_AP', label: 'Time precisa de AP' },
  { id: 'TEAM_NEEDS_AD', label: 'Time precisa de AD' },
  { id: 'TEAM_NEEDS_FRONTLINE', label: 'Time precisa de Frontline' },
  { id: 'TEAM_NEEDS_CC', label: 'Time precisa de CC' },
]

export interface PoolEntry {
  /** Chave numérica do campeão no Data Dragon (ex.: "268" para Azir). */
  championKey: string
  tier: Tier
  lanes: Lane[]
  /** Tags livres exibidas no card (ex.: "Forte Sinergia"). */
  tags: string[]
  /** Condições em que o pick vale a pena (principalmente Tier 3). */
  conditions: SituationalCondition[]
  addedAt: number
}

export interface Settings {
  overlayShortcut: string
  overlayCompactFixed: boolean
  autoAccept: boolean
  /** Atraso antes de aceitar a fila, em ms (0 = imediato). */
  autoAcceptDelayMs: number
  autoImportRunes: boolean
  itemSetInShop: boolean
  /** Por quantas horas o cache do Data Dragon é considerado válido. */
  dataCacheTtlHours: number
  /** Pasta de instalação do LoL, usada se o cliente não for encontrado pelo processo. */
  leagueInstallPath: string
  /** Faixa de elo das estatísticas agregadas (Lolalytics). */
  statsTier: StatsTier
}

export type StatsTier = 'platinum_plus' | 'emerald_plus' | 'diamond_plus' | 'master_plus'

export const STATS_TIERS: { id: StatsTier; label: string }[] = [
  { id: 'platinum_plus', label: 'Platina+' },
  { id: 'emerald_plus', label: 'Esmeralda+' },
  { id: 'diamond_plus', label: 'Diamante+' },
  { id: 'master_plus', label: 'Mestre+' },
]

export const DEFAULT_SETTINGS: Settings = {
  overlayShortcut: 'Ctrl+X',
  overlayCompactFixed: false,
  autoAccept: true,
  autoAcceptDelayMs: 0,
  autoImportRunes: false,
  itemSetInShop: false,
  dataCacheTtlHours: 24,
  leagueInstallPath: 'C:\\Riot Games\\League of Legends',
  statsTier: 'emerald_plus',
}

export interface StoreData {
  version: 1
  pool: PoolEntry[]
  settings: Settings
  /** Notas de matchup: chave "meuCampeao:inimigo" -> texto. */
  matchupNotes: Record<string, string>
}

export type GameflowPhase =
  | 'None'
  | 'Lobby'
  | 'Matchmaking'
  | 'CheckedIntoTournament'
  | 'ReadyCheck'
  | 'ChampSelect'
  | 'GameStart'
  | 'FailedToLaunch'
  | 'InProgress'
  | 'Reconnect'
  | 'WaitingForStats'
  | 'PreEndOfGame'
  | 'EndOfGame'
  | 'TerminatedInError'

export interface LcuStatus {
  connected: boolean
  phase: GameflowPhase | null
  summoner: { gameName: string; tagLine: string; profileIconId: number } | null
  region: string | null
  /** Latência da última chamada HTTP à LCU, em ms. */
  latencyMs: number | null
  lastAutoAcceptAt: number | null
  error: string | null
}

export interface ChampionSummary {
  id: string // "Azir"
  key: string // "268"
  name: string
  title: string
  tags: string[] // "Mage", "Fighter", ...
  image: string // "Azir.png"
  /** Info da Riot (0-10): attack, defense, magic, difficulty. */
  info: { attack: number; defense: number; magic: number; difficulty: number }
}

export interface DataStatus {
  version: string | null
  language: string
  lastSync: number | null
  syncing: boolean
  error: string | null
  championCount: number
  itemCount: number
  cacheBytes: number
}

/** Desempenho pessoal por campeão (partidas recentes vindas da LCU). */
export interface PersonalStats {
  [championKey: string]: { games: number; wins: number }
}

// ---------------------------------------------------------------------------
// Draft (Fase 2)

/** Veredito da matchup de lane, pelas faixas de win rate da spec (5.1). */
export type MatchupVerdict = 'ALLY' | 'SKILL' | 'ENEMY' | 'UNKNOWN'

export interface MatchupInfo {
  lane: Lane
  allyKey: string | null
  enemyKey: string | null
  /** Win rate do campeão aliado na matchup, ajustado à média do elo (50% = equilibrado). */
  wr: number | null
  games: number
  verdict: MatchupVerdict
}

export interface DraftSlot {
  cellId: number
  championKey: string | null
  /** true quando o campeão ainda é só hover (não travado). */
  hover: boolean
  lane: Lane | null
  /** Rota definida manualmente (Flex) em vez de inferida. */
  laneFromOverride: boolean
  /** Rota veio do cliente (fila ranqueada/draft), não de inferência. */
  laneFromClient: boolean
  isMe: boolean
  isLaneOpponent: boolean
  name: string | null
}

export interface CompXray {
  champions: number
  /** Percentuais 0-100. */
  ad: number
  ap: number
  cc: number
  frontline: number
  lateGame: number
  style: string
  alerts: string[]
}

export interface ScoreBreakdown {
  /** Componentes 0-100 (null = sem dados). */
  comp: number | null
  vsTeam: number | null
  lane: number | null
  meta: number | null
  /** Vantagem média contra os inimigos revelados, em pontos percentuais. */
  vsTeamDelta: number | null
  /** Win rate ajustado contra o oponente de lane, quando conhecido. */
  laneWr: number | null
  laneGames: number
  /** Ajuste pelo tier pessoal (só na aba Sua Pool). */
  tierBonus: number
}

export interface Recommendation {
  championKey: string
  score: number
  breakdown: ScoreBreakdown
  tier: Tier | null
  /** Motivos curtos exibidos no card (ex.: "Time precisa de AP"). */
  reasons: string[]
  /** Condição do Tier 3 cumprida (ou não). */
  conditionMet: boolean | null
}

export interface BanSuggestion {
  championKey: string
  reason: string
}

export interface DraftState {
  active: boolean
  demo: boolean
  phaseLabel: string
  /** Momento (epoch ms) em que acaba o timer atual. */
  timerEndsAt: number | null
  myLane: Lane | null
  myChampionKey: string | null
  allies: DraftSlot[]
  enemies: DraftSlot[]
  allyBans: string[]
  enemyBans: string[]
  matchups: MatchupInfo[]
  focus: MatchupInfo | null
  pool: Recommendation[]
  meta: Recommendation[]
  bans: BanSuggestion[]
  xray: { ally: CompXray; enemy: CompXray }
  loadingStats: boolean
  statsError: string | null
  updatedAt: number
}

export interface CompanionApi {
  window: {
    minimize(): void
    toggleMaximize(): void
    close(): void
  }
  store: {
    get(): Promise<StoreData>
    setPool(pool: PoolEntry[]): Promise<void>
    setSettings(patch: Partial<Settings>): Promise<Settings>
    setNote(key: string, text: string): Promise<void>
  }
  lcu: {
    getStatus(): Promise<LcuStatus>
    onStatus(cb: (status: LcuStatus) => void): () => void
    getPersonalStats(): Promise<PersonalStats>
  }
  draft: {
    getState(): Promise<DraftState | null>
    onState(cb: (state: DraftState | null) => void): () => void
    /** Define a rota de um inimigo manualmente (Flex). `null` volta para a inferência. */
    setEnemyLane(cellId: number, lane: Lane | null): Promise<void>
    startDemo(): Promise<void>
    stopDemo(): Promise<void>
  }
  stats: {
    /** WR de referência (ajustado) de cada campeão da pool na sua rota principal. */
    getPoolReference(): Promise<Record<string, { lane: Lane; wr: number; games: number }>>
  }
  data: {
    getStatus(): Promise<DataStatus>
    onStatus(cb: (status: DataStatus) => void): () => void
    getChampions(): Promise<ChampionSummary[]>
    refresh(): Promise<DataStatus>
  }
}
