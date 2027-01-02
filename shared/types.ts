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
  /** Atalho para trocar a build do overlay (vazio = desligado). */
  overlayCycleShortcut: string
  /** Atalho para alternar entre a faixa fina e o painel completo (vazio = desligado). */
  overlayModeShortcut: string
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
  /** Ao começar a partida, o overlay abre sozinho (o Ctrl+X pode não chegar com o jogo em foco). */
  overlayAutoOpen: 'off' | 'compact' | 'full'
  /** Tamanho do overlay (0,7 a 1,4). */
  overlayScale: number
  /** Opacidade do fundo do overlay (0,3 a 1). */
  overlayOpacity: number
  /** Modo fantasma: o overlay inteiro deixa o clique passar (nem os botões pegam). */
  overlayGhost: boolean
  /** Comportamento quando você morre. */
  overlayDeadMode: 'always' | 'hideWhenDead' | 'onlyWhenDead'
  /** Mostra lane/skills no começo e itens/ameaças depois dos 14 min. */
  overlayPhaseLayout: boolean
  /** Avisos curtos quando um inimigo fecha um item. */
  overlayItemAlerts: boolean
  /** Troca itens da build conforme o time inimigo (com o motivo). */
  overlayAdaptBuild: boolean
  /** Blocos visíveis do overlay. */
  overlayBlocks: OverlayBlocks
  /** Posição salva de cada modo do overlay (canto superior esquerdo da janela). */
  overlayPositions: Partial<Record<'full' | 'compact', { x: number; y: number }>>
  /** Meta de CS por minuto. */
  csTarget: number
  /** Suas metas de acúmulo por campeão (id do Data Dragon): [10, 15, 20, 30 min]. */
  stackTargets: Record<string, number[]>
  /** Tecla do Flash: o app sempre coloca o Flash nela ao importar. */
  flashKey: 'D' | 'F'
  /** Abre escondido junto com o Windows e espera o LoL. */
  startWithWindows: boolean
  /** Mostra a janela quando o cliente do LoL abre. */
  showOnLolOpen: boolean
  /** O X da janela só esconde o app (fica na bandeja, perto do relógio). */
  closeToTray: boolean
  /** Já respondeu "Agora não" ao aviso do modo administrador. */
  adminPromptDismissed: boolean
}

export type OverlayBlockId =
  | 'build'
  | 'shopping'
  | 'runes'
  | 'skills'
  | 'spike'
  | 'note'
  | 'lane'
  | 'cs'
  | 'radar'
  | 'situational'
  | 'teamGold'
  | 'resists'
  | 'objectives'
  | 'lanePlan'
  | 'timers'
  | 'enemyAdc'
  | 'botDuo'
  | 'champGuide'

export type OverlayBlocks = Record<OverlayBlockId, boolean>

export const OVERLAY_BLOCKS: { id: OverlayBlockId; label: string }[] = [
  { id: 'build', label: 'Build core e inicial' },
  { id: 'shopping', label: 'Lista de compras' },
  { id: 'runes', label: 'Runas ativas (até 1:30 de jogo)' },
  { id: 'skills', label: 'Ordem de skills' },
  { id: 'spike', label: 'Power spike' },
  { id: 'lane', label: 'Você vs oponente de lane' },
  { id: 'cs', label: 'Meta de CS' },
  { id: 'note', label: 'Nota da matchup' },
  { id: 'radar', label: 'Radar de ameaças' },
  { id: 'situational', label: 'Situacionais' },
  { id: 'teamGold', label: 'Ouro em itens por time' },
  { id: 'resists', label: 'Resistências inimigas' },
  { id: 'objectives', label: 'Objetivos' },
  { id: 'lanePlan', label: 'Plano da lane' },
  { id: 'timers', label: 'Próximo objetivo (dragão, barão…)' },
  { id: 'enemyAdc', label: 'Ouro e KDA do ADC inimigo' },
  { id: 'botDuo', label: 'Bot 2v2 (quando você é ADC ou suporte)' },
  { id: 'champGuide', label: "Evolução da Kai'Sa, arma do Aphelios e meta de acúmulos" },
]

export const DEFAULT_OVERLAY_BLOCKS: OverlayBlocks = {
  build: true,
  shopping: true,
  runes: true,
  skills: true,
  spike: true,
  note: true,
  lane: true,
  cs: true,
  radar: true,
  situational: true,
  teamGold: true,
  resists: true,
  objectives: true,
  lanePlan: true,
  timers: true,
  enemyAdc: true,
  botDuo: true,
  champGuide: true,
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
  overlayCycleShortcut: 'Ctrl+Z',
  overlayModeShortcut: 'Ctrl+B',
  overlayCompactFixed: false,
  autoAccept: true,
  autoAcceptDelayMs: 0,
  autoImportRunes: false,
  itemSetInShop: false,
  dataCacheTtlHours: 24,
  leagueInstallPath: 'C:\\Riot Games\\League of Legends',
  statsTier: 'emerald_plus',
  overlayAutoOpen: 'compact',
  overlayScale: 1,
  overlayOpacity: 0.9,
  overlayGhost: false,
  overlayDeadMode: 'always',
  overlayPhaseLayout: true,
  overlayItemAlerts: false,
  overlayAdaptBuild: true,
  overlayBlocks: DEFAULT_OVERLAY_BLOCKS,
  overlayPositions: {},
  csTarget: 7,
  stackTargets: {},
  flashKey: 'D',
  startWithWindows: true,
  showOnLolOpen: true,
  closeToTray: true,
  adminPromptDismissed: false,
}

export interface StoreData {
  version: 1
  pool: PoolEntry[]
  settings: Settings
  /** Notas de matchup: chave "meuCampeao:inimigo" -> texto. */
  matchupNotes: Record<string, string>
  /** Build favorita por campeão. */
  favorites: Record<string, FavoriteBuild>
  /** Layout do overlay por campeão (blocos e posição). */
  overlayProfiles: Record<string, OverlayProfile>
  /** Partidas registradas pelo app (mais recente primeiro). */
  history: MatchRecord[]
  /** Partidas antigas lidas do cliente do LoL (sem PDL nem dados dos 10 min). */
  imported: MatchRecord[]
  /** Não importa partidas anteriores a este momento (o histórico foi apagado). */
  importSince: number
  /** Estilo de build lembrado por campeão. */
  styles: Record<string, BuildStyleId>
  /** Notas gerais por campeão (chave do campeão). */
  championNotes: Record<string, string>
  /** Meta da semana (null = nenhuma). */
  goal: WeeklyGoal | null
  /** As suas contas que já entraram no cliente com o app aberto. */
  accounts: Account[]
  /** A conta principal que você marcou (null = a primeira da lista). */
  mainAccount: string | null
}

/** Uma conta sua do LoL (só o que aparece no seu perfil; fica no computador). */
export interface Account {
  /** Identificador fixo da Riot: não muda quando você troca de nome. */
  id: string
  name: string
  tag: string
  icon: number
}

export interface FavoriteBuild {
  label: string
  build: OtpBuild
  savedAt: number
}

export interface OverlayProfile {
  blocks: OverlayBlocks
  positions: Settings['overlayPositions']
  savedAt: number
}

export interface MatchRecord {
  at: number
  /** Id da partida e fila no cliente (só nas importadas; a fila também nas ranqueadas do app). */
  gameId?: number
  queueId?: number | null
  /** Conta em que você jogou (id de Account); ausente nas partidas antigas ainda não identificadas. */
  account?: string
  championKey: string
  lane: Lane | null
  enemyKey: string | null
  /** null quando a partida acabou sem o resultado (ex.: o app fechou antes). */
  win: boolean | null
  kills: number
  deaths: number
  assists: number
  cs: number
  durationSec: number
  /** Modo da partida (padrão: Summoner's Rift). */
  mode?: GameMode
  /** CS, mortes e ouro em itens contra o oponente de rota aos 10 minutos (null se a partida não chegou lá). */
  cs10?: number | null
  deaths10?: number | null
  goldDiff10?: number | null
  /** Ouro em itens contra o oponente de rota no fim. */
  goldDiff?: number | null
  /** PDL antes e depois (só ranqueadas). */
  lp?: LpChange | null
  /** Nome da build que você estava seguindo. */
  buildLabel: string | null
  /** Itens no fim da partida (ids). */
  items?: number[]
  /** Parceiro de bot: o suporte quando você é ADC, o ADC quando você é suporte. */
  allyKey?: string | null
  /** Ouro ganho na partida. */
  gold?: number | null
  /** Acúmulos no fim da partida, digitados por você (campeões de stack). */
  stacks?: number | null
  /** Dano a campeões e a sua parte do dano do time (0 a 1); null se o cliente não informou. */
  damage?: number | null
  damageShare?: number | null
  /** Participação nos abates do time (0 a 1). */
  killShare?: number | null
  /** Placar de visão. */
  vision?: number | null
}

/** Raio-X da partida, do minuto a minuto do cliente. */
export interface MatchDetail {
  gameId: number
  /** Ouro total em cada minuto (o seu e o do oponente de rota). */
  gold: { min: number; me: number; enemy: number | null }[]
  /** Suas mortes: segundo da partida, campeão que matou (null = torre ou monstro) e quantos ajudaram. */
  deaths: { t: number; killerKey: string | null; helpers: number }[]
}

export interface ReplayStatus {
  gameId: number | null
  step: 'idle' | 'preparing' | 'loading' | 'done' | 'manual' | 'error'
  message: string | null
}

export type WeeklyGoalId = 'deaths10' | 'cs' | 'lane' | 'lead' | 'deaths'

export interface WeeklyGoal {
  id: WeeklyGoalId
  target: number
  /** Quando começou: conta as partidas dos 7 dias seguintes. */
  since: number
}

export interface PatchChange {
  label: string
  before: string | null
  after: string | null
  tone: 'buff' | 'nerf' | 'neutral'
}

export interface PatchEntry {
  key: string
  name: string
  image: string
  changes: PatchChange[]
}

/** O que mudou no patch para a sua pool e os seus itens. */
export interface PatchReport {
  version: string
  /** Número do patch como a Riot escreve (ex.: 26.24). */
  label: string
  previous: string
  champions: PatchEntry[]
  items: PatchEntry[]
}

/** O seu desempenho contra um campeão na rota. */
export interface PersonalVs {
  enemyKey: string
  games: number
  wins: number
  /** Médias aos 10 min (null se nenhuma partida tem esse dado). */
  deaths10: number | null
  goldDiff10: number | null
  cs10: number | null
  /** Build da última vitória. */
  winBuild: string | null
  /** 3+ jogos e 40% de vitórias ou menos. */
  hard: boolean
}

export interface RankSnapshot {
  tier: string
  division: string
  lp: number
}

export interface LpChange {
  queue: 'SOLO' | 'FLEX'
  before: RankSnapshot
  after: RankSnapshot | null
  /** Diferença em PDL (conta subidas e quedas de divisão). */
  delta: number | null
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
  | 'WatchInProgress'
  | 'Reconnect'
  | 'WaitingForStats'
  | 'PreEndOfGame'
  | 'EndOfGame'
  | 'TerminatedInError'

export interface LcuStatus {
  connected: boolean
  phase: GameflowPhase | null
  summoner: { gameName: string; tagLine: string; profileIconId: number; puuid: string | null } | null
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

/** O que cada número da pool compara: um campeão, a dupla ou a média com um time. */
export type PickSignalId = 'lane' | 'enemyPartner' | 'myPartner' | 'allies' | 'enemies'

export interface PickSignal {
  id: PickSignalId
  /** Campeões comparados (vazio = ainda não escolheram). */
  keys: string[]
  /** Win rate ajustado à média do elo (média, quando são vários campeões). */
  wr: number | null
  games: number
}

export interface Recommendation {
  championKey: string
  score: number
  breakdown: ScoreBreakdown
  tier: Tier | null
  /** Motivos curtos exibidos no card (ex.: "Time precisa de AP"). */
  reasons: string[]
  signals: PickSignal[]
  /** Condição do Tier 3 cumprida (ou não). */
  conditionMet: boolean | null
}

export interface BanSuggestion {
  championKey: string
  reason: string
  /** Os seus resultados contra ele (se já jogou contra). */
  personal?: { wins: number; losses: number } | null
}

export interface DraftState {
  active: boolean
  demo: boolean
  /** Modo da Seleção (ARAM e Arena não têm rotas nem matchups). */
  mode?: GameMode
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
  /** O seu histórico contra o provável oponente de rota. */
  opponentRecord?: PersonalVs | null
  /** Análise 2v2 da rota de baixo (quando você é ADC ou suporte). */
  botLane?: BotLaneAnalysis | null
  xray: { ally: CompXray; enemy: CompXray }
  loadingStats: boolean
  statsError: string | null
  updatedAt: number
}

/** Uma linha da análise 2v2: WR (ajustado à média do elo) e jogos. */
export interface BotLaneLine {
  id: 'vsAdc' | 'vsSup' | 'duo' | 'theirDuo'
  /** Os dois campeões da linha (o primeiro é sempre do seu lado, menos em "theirDuo"). */
  keys: [string, string]
  wr: number
  games: number
}

export interface BotLanePick {
  championKey: string
  wr: number
  games: number
}

export interface BotLaneAnalysis {
  /** A sua rota: ADC (BOTTOM) ou suporte (UTILITY). */
  role: 'BOTTOM' | 'UTILITY'
  me: string
  /** Seu parceiro de rota e a dupla inimiga (null = ainda não escolheu). */
  partner: string | null
  enemyAdc: string | null
  enemySup: string | null
  lines: BotLaneLine[]
  /** Média das linhas (a dupla deles conta ao contrário). null sem nenhuma linha. */
  score: number | null
  verdict: MatchupVerdict
  tip: string | null
  /** Melhores parceiros para o seu campeão (quando o seu parceiro ainda não travou). */
  bestPartners: BotLanePick[]
  /** Campeões da rota do parceiro inimigo que mais te atrapalham (quando ele ainda não escolheu). */
  threats: BotLanePick[]
}

// ---------------------------------------------------------------------------
// Builds dos Top Monos (Fase 3)

export interface RunePage {
  primaryStyleId: number
  subStyleId: number
  /** Keystone + 3 da árvore primária, 2 da secundária e 3 fragmentos (ordem do cliente). */
  selectedPerkIds: number[]
}

export interface OtpBuild {
  games: number
  winRate: number | null
  runes: RunePage | null
  spells: [number, number] | null
  startItems: number[]
  boots: number | null
  coreItems: number[]
  /** Itens situacionais que o player usa, do mais para o menos usado. */
  situational: number[]
  /** Prioridade de maximização, ex.: ["W", "Q", "E"]. */
  skillPriority: string[]
  /** Skill upada em cada nível (1 a 18): "Q" | "W" | "E" | "R". */
  skillOrder: string[]
}

export type BuildKind = 'Favorita' | 'Vs oponente' | 'Mais popular' | 'Maior WR' | 'Estilo' | 'Mono' | 'Main' | 'Especialista'

/** Modo de jogo: Summoner's Rift (ranqueada/normal), ARAM ou Arena. */
export type GameMode = 'SR' | 'ARAM' | 'ARENA'

/** Mapa do LoL -> modo do app (11 = Summoner's Rift, 12 = ARAM, 30 = Arena). */
export function modeFromMap(mapId: number | null | undefined): GameMode | null {
  if (mapId === 11 || mapId === undefined || mapId === null || mapId === 0) return 'SR'
  if (mapId === 12) return 'ARAM'
  if (mapId === 30) return 'ARENA'
  return null
}

export type BuildStyleId = 'ap' | 'tank' | 'lethality' | 'crit' | 'onhit' | 'fighter'

/** Um jeito de jogar o campeão (ex.: Kayn vermelho), somando as partidas dos Monos. */
export interface BuildStyle {
  id: BuildStyleId
  /** Id da build correspondente em `players`. */
  playerId: string
  label: string
  sub: string
  color: string
  winRate: number
  games: number
  /** % das partidas dos Monos nesse estilo. */
  share: number
  hint: string | null
  /** Encaixa melhor contra o time inimigo atual. */
  recommended: boolean
}

export interface LanePhase {
  id: 'early' | 'mid' | 'late'
  label: string
  /** WR seu nessa fase da partida contra o oponente (escala do app, 50 = equilibrado). */
  wr: number | null
  games: number
  edge: 'me' | 'enemy' | 'even' | null
}

/** Plano da lane: quem é mais forte em cada fase e quando cada um fica forte. */
export interface LanePlan {
  enemyKey: string
  games: number
  phases: LanePhase[]
  spikes: { me: string[]; enemy: string[] }
  tip: string
}

export interface OtpPlayer {
  id: string
  /** Tipo da build: agregadas (Mais popular, Maior WR), sua Favorita ou de um player. */
  kind: BuildKind
  /** Fração das partidas do player nesse campeão (0-1), quando conhecida. */
  playRate: number | null
  /** "Pro" ou "Streamer", quando o DeepLoL marca. */
  proStreamer: string | null
  /** Recomendada contra a comp inimiga atual (motivo curto). */
  vsComp: string | null
  name: string
  tag: string
  /** Nome conhecido (pro/streamer), quando houver. */
  alias: string | null
  region: string
  tier: string
  lp: number
  games: number
  winRate: number
  /** Posição no ranking de OTPs da região. */
  rank: number
  build: OtpBuild | null
  /** Ícone de invocador (foto do perfil no LoL), quando conhecido. */
  iconId?: number | null
  /** Time, quando é pro. */
  team?: string | null
  kda?: number | null
  /** Fração do dano do time que ele causa (0-1). */
  damageShare?: number | null
  /** Builds diferentes que o player já jogou (usadas para achar os estilos). */
  variants?: OtpBuild[]
  /** Uma build por runa principal, da mais jogada para a menos (os itens são os feitos com aquela runa). */
  runeOptions?: OtpBuild[]
  /** Só na recomendada pelos Monos: o que eles fazem nessa situação. */
  evidence?: MonoEvidence
  /** Contas das partidas dos Monos para o detalhe da build (só em Summoner's Rift). */
  stats?: BuildStats
  /** Na recomendada: o que cada Mono fez no recorte. */
  monos?: MonoSummary[]
  hints?: SituationalHint[]
}

/** Item da build: minuto em que costuma ser fechado e em quantos jogos foi feito. */
export interface ItemStep {
  id: number
  minute: number | null
  games: number
  of: number
}

export interface BuildStats {
  games: number
  wins: number
  /** Partidas com a runa principal da build. */
  runeGames: number
  spells: { ids: [number, number]; games: number }[]
  core: ItemStep[]
  boots: ItemStep | null
  /** O que costuma vir depois dos itens principais. */
  next: ItemStep | null
  /** Partidas do Mono contra o oponente de agora (só nas builds de um player). */
  vsGames?: number
}

export interface MonoSummary {
  id: string
  name: string
  iconId: number | null
  wins: number
  losses: number
  rune: number
  spells: [number, number]
  items: number[]
}

export interface SituationalHint {
  id: number
  why: string | null
  /** O time inimigo desta partida pede por ele. */
  hot: boolean
}

/** Quantas partidas dos Monos usaram a runa, os feitiços e o 1º item recomendados. */
export interface MonoCount {
  games: number
  rune: number
  spells: number
  itemGames: number
  item: number
}

/** A conta por trás da build recomendada pelos Monos. */
export interface MonoEvidence {
  /** Recorte da conta: contra o oponente, contra campeões do mesmo tipo ou todas as partidas. */
  scope: 'opponent' | 'kind' | 'all'
  kindLabel: string | null
  /** O que foi recomendado (as contagens são dele, mesmo se você trocar a runa no card). */
  pick: { rune: number; spells: [number, number]; item: number | null }
  /** Partidas dos Monos contra esse oponente na rota. */
  opponentGames: number
  here: MonoCount
  overall: MonoCount
  /** Runas principais usadas no recorte. */
  runes: { id: number; games: number }[]
  players: ({ name: string; tier: string; lp: number } & MonoCount)[]
}

export interface ChampionBuilds {
  championKey: string
  lane: Lane | null
  players: OtpPlayer[]
  loading: boolean
  error: string | null
  /** Modo de jogo das builds (ARAM e Arena têm builds próprias). */
  mode?: GameMode
  /** Oponente de rota usado na build "Vs oponente" e no plano da lane. */
  opponentKey?: string | null
  lanePlan?: LanePlan | null
  /** Leitura das partidas dos Monos contra o oponente (some quando termina). */
  monoProgress?: { done: number; total: number } | null
  /** Estilos do campeão (vazio quando ele tem um só). */
  styles?: BuildStyle[]
}

export interface ImportResult {
  ok: boolean
  /** O que foi aplicado (ex.: ["Runas", "Feitiços", "Item Set"]). */
  applied: string[]
  message: string
}

/** Dados estáticos do patch que a interface precisa para nomes e ícones. */
export interface StaticData {
  version: string
  items: Record<string, { name: string; gold: number; image: string; tags: string[]; from?: number[]; stats?: ItemStats; sr?: boolean }>
  spells: Record<string, { name: string; image: string }>
  runes: Record<string, { name: string; icon: string }>
  /** Árvore (estilo) de cada runa: id da runa -> id do estilo (8000, 8100…). */
  runeStyle?: Record<string, number>
  /** Habilidades por campeão (Q, W, E, R): nome e imagem. */
  abilities: Record<string, { key: string; name: string; image: string }[]>
  /** Passiva por campeão, para as dicas do radar. */
  passives?: Record<string, { name: string; image: string }>
  /** Atributos base por campeão (chave): alcance, dano e velocidade de ataque. */
  champStats?: Record<string, ChampBaseStats>
}

/** Atributos que um item dá (Vel. de Ataque em %). */
export interface ItemStats {
  ad?: number
  ap?: number
  as?: number
  /** Chance de crítico (%). */
  crit?: number
  lethality?: number
  haste?: number
  hp?: number
  mana?: number
  armor?: number
  mr?: number
  /** Roubo de vida (%). */
  lifesteal?: number
  /** Penetração (%). */
  armorPen?: number
  magicPen?: number
}

export interface ChampBaseStats {
  range: number
  ad: number
  adPerLevel: number
  as: number
  asPerLevel: number
}

// ---------------------------------------------------------------------------
// Overlay in-game (Fase 4)

export type ThreatProfile = 'AD Burst' | 'AP Burst' | 'DPS/Crítico' | 'Tanque/Armadura' | 'Tanque/MR' | 'Cura Alta' | 'Bruiser'

export interface ThreatInfo {
  championKey: string
  name: string
  lane: Lane | null
  kills: number
  deaths: number
  assists: number
  level: number
  /** Diferença estimada de ouro em relação à média da partida. */
  goldDiff: number
  profile: ThreatProfile
  /** Se cura muito pelas próprias habilidades. */
  heals: boolean
  /** Itens completos (não componentes) no inventário. */
  items: number[]
  /** Item que responde a ele: já comprado, já na sua build ou situacional (null). */
  answer?: { itemId: number; have: 'owned' | 'build' | null }
}

export interface SituationalPick {
  itemId: number
  reason: string
}

/** Peça da lista de compras. first = a que mais ajuda agora; afford = também cabe no ouro; wait = pode esperar. */
export interface ShoppingPart {
  id: number
  count: number
  /** O que falta pagar (já desconta o inventário). */
  price: number
  status: 'first' | 'afford' | 'wait' | 'owned'
  /** Peça menor, que faz parte desta outra peça. */
  forId?: number
  /** Quanto a peça aumenta o seu dano agora, em % (estimativa). */
  gain?: number
}

export interface ShoppingList {
  kind: 'start' | 'item'
  itemId: number | null
  total: number
  missing: number
  canFinish: boolean
  /** Custo para juntar as peças. */
  combine: number
  parts: ShoppingPart[]
  /** Falta pouco para uma peça bem mais forte que as que cabem agora. */
  save?: { id: number; missing: number; gain: number } | null
  /** Lembrete da bota, quando você ainda não tem uma. */
  boots: { id: number; price: number; afford: boolean } | null
}

/** Troca feita na build por causa do time inimigo. */
export interface BuildSwap {
  slot: 'boots' | 'core'
  from: number
  to: number
  reason: string
  detail: string
  /** false quando você desfez a troca. */
  active: boolean
}

export interface OverlayState {
  inGame: boolean
  /** Tela de carregamento: o jogo ainda não abriu os dados ao vivo; o overlay usa o que veio da Seleção. */
  loading?: boolean
  gameTime: number
  myChampionKey: string | null
  myLane: Lane | null
  enemyKey: string | null
  verdict: MatchupVerdict
  matchupWr: number | null
  players: { id: string; label: string }[]
  playerIndex: number
  build: OtpBuild | null
  /** Itens que você já tem. */
  owned: number[]
  currentGold: number
  /** Próximo item da build e quanto falta. */
  nextItem: { id: number; missing: number } | null
  shopping?: ShoppingList | null
  swaps?: BuildSwap[]
  level: number
  /** Níveis atuais de Q, W, E, R. */
  abilityLevels: Record<string, number>
  nextSkill: string | null
  powerSpike: string | null
  /** Ouro estimado seu vs do oponente de lane (para a barra). */
  laneGold: { me: number; enemy: number } | null
  threats: ThreatInfo[]
  situational: SituationalPick[]
  note: string
  compact: boolean
  isDead: boolean
  lane: { me: LaneSide; enemy: LaneSide | null } | null
  cs: { perMin: number; target: number } | null
  /** Dá para comprar o próximo item ou um componente dele. */
  buyAlert: { itemId: number; full: boolean } | null
  teamGold: { ally: number; enemy: number; lanes: { lane: Lane; ally: number; enemy: number }[] } | null
  resists: { armor: { name: string; count: number }[]; mr: { name: string; count: number }[]; tip: string | null } | null
  objectives: { ally: ObjectiveCount; enemy: ObjectiveCount } | null
  /** Próximos objetivos (nascimento em segundos de jogo; já nasceu se gameTime >= spawnAt). */
  upcoming?: { id: 'dragon' | 'elder' | 'grubs' | 'herald' | 'baron' | `inhib-${string}`; label: string; spawnAt: number }[] | null
  /** Modo da partida (ARAM e Arena escondem o que é de rota e de objetivos). */
  mode?: GameMode
  /** Lado do mapa em que você está. */
  side?: 'BLUE' | 'RED' | null
  /** Plano da lane contra o oponente (Summoner's Rift). */
  lanePlan?: LanePlan | null
  /** ADC inimigo (Summoner's Rift): KDA, CS, nível e ouro em itens. */
  enemyAdc?: LaneSide | null
  /** Bot 2v2 ao vivo (quando você é ADC ou suporte). */
  botDuo?: { ally: DuoSide; enemy: DuoSide } | null
  /** Conteúdo do campeão: evolução da Kai'Sa, arma do Aphelios, meta de acúmulos. */
  champGuide?: OverlayChampGuide | null
  alerts: { id: string; text: string; at: number }[]
  /** Blocos e posição deste campeão vêm de um perfil salvo. */
  profileActive: boolean
}

/** Cursor em relação à janela do overlay (em pixels da página). */
export interface OverlayCursor {
  inside: boolean
  x: number
  y: number
  /** A janela está pegando o mouse agora. */
  catching: boolean
}

export interface LaneSide {
  championKey: string
  level: number
  cs: number
  kills: number
  deaths: number
  assists: number
  itemGold: number
}

/** Uma dupla da rota de baixo: ADC e suporte somados. */
export interface DuoSide {
  adc: LaneSide | null
  sup: LaneSide | null
  itemGold: number
  kills: number
  deaths: number
  assists: number
}

export interface ObjectiveCount {
  dragons: string[]
  barons: number
  heralds: number
  grubs: number
  towers: number
  inhibs: number
}

/** Modo administrador (Windows): o LoL bloqueia atalhos de apps comuns com o jogo em foco. */
export interface SystemStatus {
  windows: boolean
  /** O app está rodando como administrador agora. */
  elevated: boolean
  /** As tarefas do Windows (abrir como administrador sem pedir senha) já foram criadas. */
  taskInstalled: boolean
  /** Ativação em andamento. */
  busy: boolean
  error: string | null
}

export interface UpdateStatus {
  current: string
  latest: string | null
  state: 'idle' | 'checking' | 'upToDate' | 'downloading' | 'ready' | 'error'
  progress: number
  error: string | null
  notes: string | null
}

export interface GameStatus {
  inGame: boolean
  shortcut: string
  shortcutOk: boolean
  mode: 'hidden' | 'full' | 'compact'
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
    clearHistory(): Promise<void>
    setChampionNote(championKey: string, text: string): Promise<void>
    /** Acúmulos no fim de uma partida (campeões de stack). null apaga. */
    setMatchStacks(at: number, stacks: number | null): Promise<void>
    /** Começa uma meta da semana (null tira). */
    setGoal(goal: Pick<WeeklyGoal, 'id' | 'target'> | null): Promise<void>
    /** Marca a conta principal: só ela conta no PDL e no calendário. */
    setMainAccount(id: string): Promise<void>
    onChange(cb: (data: StoreData) => void): () => void
  }
  lcu: {
    getStatus(): Promise<LcuStatus>
    onStatus(cb: (status: LcuStatus) => void): () => void
  }
  draft: {
    getState(): Promise<DraftState | null>
    onState(cb: (state: DraftState | null) => void): () => void
    /** Define a rota de um inimigo manualmente (Flex). `null` volta para a inferência. */
    setEnemyLane(cellId: number, lane: Lane | null): Promise<void>
    startDemo(): Promise<void>
    stopDemo(): Promise<void>
    getBuilds(): Promise<ChampionBuilds | null>
    onBuilds(cb: (b: ChampionBuilds | null) => void): () => void
    selectPlayer(index: number): Promise<void>
    /** Troca a runa principal da build (uma das `runeOptions`), com os itens feitos com ela. */
    chooseRune(index: number, keystone: number): Promise<void>
    getSelectedPlayer(): Promise<number>
    importBuild(): Promise<ImportResult>
    /** Marca/desmarca a build selecionada como favorita do campeão. */
    toggleFavorite(index: number): Promise<void>
    /** Escolhe o estilo da build; com `remember`, vale para as próximas partidas com o campeão. */
    chooseStyle(id: BuildStyleId, remember: boolean): Promise<void>
  }
  overlay: {
    getState(): Promise<OverlayState | null>
    onState(cb: (s: OverlayState | null) => void): () => void
    setCompact(compact: boolean): Promise<void>
    cyclePlayer(delta: number): Promise<void>
    hide(): Promise<void>
    /** Desfaz ou refaz a troca que coloca este item na build. */
    toggleSwap(itemId: number): Promise<void>
    /** O mouse entrou/saiu de uma área clicável (o resto da janela deixa o clique passar para o jogo). */
    setInteractive(interactive: boolean): void
    /** Posição do cursor medida pelo main (alguns movimentos não chegam à janela). */
    onCursor(cb: (c: OverlayCursor) => void): () => void
    /** Arrastar pela alça: o main segue o cursor até dragEnd. */
    dragStart(): void
    dragEnd(): void
    /** Pede foco de teclado para editar a nota (e devolve depois). */
    setEditing(editing: boolean): void
    saveNote(text: string): Promise<void>
    /** Mostra/oculta o painel (mesmo efeito do atalho), a partir da janela principal. */
    toggle(): Promise<void>
    /** Muda o tamanho do overlay (+0,1 ou -0,1). */
    zoom(delta: number): Promise<void>
    /** Salva/remove o layout atual como perfil do seu campeão. */
    saveProfile(): Promise<void>
    removeProfile(championKey: string): Promise<void>
    getGameStatus(): Promise<GameStatus>
    onGameStatus(cb: (s: GameStatus) => void): () => void
    /** A partida acabou e foi registrada no histórico. */
    onMatchEnded(cb: (rec: MatchRecord) => void): () => void
  }
  match: {
    /** Ouro por minuto e mortes; null se o cliente não tem (fechado ou partida antiga). */
    getDetail(rec: Pick<MatchRecord, 'gameId' | 'championKey' | 'enemyKey' | 'win'>): Promise<MatchDetail | null>
    /** Abre o replay um pouco antes deste segundo da partida. */
    openReplay(gameId: number, second: number): Promise<ReplayStatus>
    onReplay(cb: (s: ReplayStatus) => void): () => void
    /** O jogo já deixa o app pular para o minuto? null = game.cfg não encontrado. */
    replayApiEnabled(): Promise<boolean | null>
    enableReplayApi(): Promise<{ ok: boolean; error: string | null }>
  }
  stats: {
    /** WR de referência (ajustado) de cada campeão da pool na sua rota principal. */
    getPoolReference(): Promise<Record<string, { lane: Lane; wr: number; games: number }>>
  }
  champ: {
    /** Página do campeão no Hub (seus números + elo). */
    getPage(championKey: string, lane: Lane | null): Promise<ChampionPage | null>
    /** Rotas e win rate de todos os campeões (aba Campeões). */
    getIndex(): Promise<ChampionIndex>
    /** Importa a build favorita (runas, feitiços e Item Set). */
    importFavorite(championKey: string): Promise<ImportResult>
  }
  system: {
    getStatus(): Promise<SystemStatus>
    onStatus(cb: (s: SystemStatus) => void): () => void
    /** Cria as tarefas do Windows (pede permissão uma vez) e reabre o app como administrador. */
    enableAdmin(): Promise<SystemStatus>
  }
  updates: {
    getStatus(): Promise<UpdateStatus>
    onStatus(cb: (s: UpdateStatus) => void): () => void
    check(): Promise<UpdateStatus>
    /** Reinicia o app na versão nova. */
    restart(): Promise<void>
  }
  data: {
    /** Mudanças do patch para a pool e os itens que você usa. */
    getPatchReport(): Promise<PatchReport | null>
    getStatus(): Promise<DataStatus>
    onStatus(cb: (status: DataStatus) => void): () => void
    getChampions(): Promise<ChampionSummary[]>
    getStatic(): Promise<StaticData | null>
    refresh(): Promise<DataStatus>
  }
}

/** ID do Flash no Data Dragon. */
export const FLASH_ID = 4

/** Ordena os feitiços [D, F] para o Flash ficar na tecla escolhida. */
export function orderSpells(spells: [number, number], flashKey: 'D' | 'F'): [number, number] {
  const [a, b] = spells
  if (a === FLASH_ID && flashKey === 'F') return [b, a]
  if (b === FLASH_ID && flashKey === 'D') return [b, a]
  return [a, b]
}

// ---------------------------------------------------------------------------
// Conteúdo por campeão (overlay) e página do campeão (Hub)

export type EvolutionSkill = 'Q' | 'W' | 'E'

export interface EvolutionLine {
  skill: EvolutionSkill
  /** "AD adicional", "Poder de Habilidade", "Vel. de Ataque adicional". */
  label: string
  have: number
  need: number
  /** "%" para velocidade de ataque. */
  unit: string
  done: boolean
  /** Itens que você pode comprar para chegar lá (mais barato primeiro). */
  closers: { id: number; gives: number; closes: boolean }[]
}

export interface OverlayChampGuide {
  kaisa?: { lines: EvolutionLine[]; order: EvolutionSkill[]; style: 'AD' | 'AP' } | null
  aphelios?: { main: string | null; next: string | null; tip: string } | null
  stack?: StackNow | null
}

export interface StackNow {
  championId: string
  label: string
  /** Meta para o minuto atual. */
  target: number
  minute: number
  next: { value: number; label: string; etaMin: number | null } | null
}

export interface PageMatchupRow {
  championKey: string
  /** Win rate no elo (normalizado: 50% = equilibrado). */
  wr: number | null
  n: number
  myGames: number
  myWins: number
}

export interface PageAdcRow extends PageMatchupRow {
  adc: boolean
  /** Poucos jogos no elo: o win rate ainda varia muito. */
  fewGames: boolean
  range: number | null
  rangeDiff: number | null
  tip: string
}

export interface ChampionLane {
  lane: Lane
  /** Win rate no elo (normalizado: 50% = equilibrado). */
  wr: number
  games: number
  /** % dos jogos do campeão nesta rota. */
  pct: number
}

/** Aba Campeões: por chave do campeão. */
export type ChampionIndex = Record<string, { lanes: ChampionLane[]; filters: Lane[] }>

export interface PageInsight {
  tone: 'good' | 'bad'
  text: string
}

export interface ChampionPage {
  championKey: string
  lane: Lane | null
  lanes: Lane[]
  fewGames: boolean
  mine: {
    games: number
    wins: number
    wr: number | null
    kda: number | null
    csPerMin: number | null
    deaths10: number | null
    cs10: number | null
    goldDiff10: number | null
    deaths: number | null
  }
  elo: { wr: number | null; kda: number | null; csPerMin: number | null; deaths: number | null; games: number } | null
  /** Partidas mais antigas primeiro. */
  evolution: { at: number; win: boolean; wrRolling: number; csPerMin: number | null }[]
  durations: { label: string; games: number; wins: number; eloWr: number | null }[]
  durationTip: string | null
  weaknesses: PageInsight[]
  strengths: PageInsight[]
  builds: { label: string; items: number[]; games: number; wins: number; wr: number | null; source: 'mine' | 'elo' }[]
  counters: PageMatchupRow[]
  strongAgainst: PageMatchupRow[]
  synergy: { lane: Lane; rows: PageMatchupRow[] } | null
  bans: PageMatchupRow[]
  /** Força por duração da partida no elo e itens que mais ganham em cada posição. */
  spikes: { durations: { label: string; wr: number | null }[]; slots: { slot: number; id: number; wr: number; pr: number }[] } | null
  /** Componentes da build core do mais caro ao mais barato, para planejar a volta à base. */
  shopping: { gold: number; itemId: number; forItem: number | null }[]
  /** ADC: todas as matchups do bot, das mais comuns para as mais raras. `adc` = atirador; os outros são magos etc. */
  enemyAdcs: PageAdcRow[]
  myRange: number | null
  stackHistory: { at: number; minutes: number; stacks: number; target: number | null }[]
}
