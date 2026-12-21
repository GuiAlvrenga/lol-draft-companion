import type { ChampionSummary, Lane, OverlayState, StaticData } from '../../shared/types'
import type { BuildService } from './buildService'
import { classifyMatchup } from './draftEngine'
import { lolalyticsSlug, normalizeWr, type MatchupStats } from './providers/matchupStats'
import {
  buildThreats,
  estimateGold,
  findChampion,
  findMe,
  isCompletedItem,
  laneOf,
  powerSpikeLine,
  recommendSituational,
  type LiveGameData,
  type LivePlayer,
} from './threatEngine'

const POLL_IN_GAME_MS = 2000
const POLL_IDLE_MS = 4000

/**
 * Lê a partida pela Live Client Data API e monta o estado do overlay:
 * build do Mono com progresso, skills, power spike, nota, radar e situacionais.
 */
export class OverlayService {
  private state: OverlayState | null = null
  private timer: NodeJS.Timeout | null = null
  private stopped = false
  private matchupCache = new Map<string, number | null>()
  private inGame = false
  private warned = false

  constructor(
    private readonly live: { allGameData(): Promise<LiveGameData | null> },
    private readonly stats: MatchupStats,
    private readonly builds: BuildService,
    private readonly getChampions: () => ChampionSummary[],
    private readonly getStatic: () => Promise<StaticData | null>,
    private readonly getNotes: () => Record<string, string>,
    private readonly onState: (s: OverlayState | null) => void,
    private readonly onGame: (inGame: boolean) => void,
    private readonly log: (msg: string) => void = () => {},
  ) {}

  getState(): OverlayState | null {
    return this.state
  }

  start(): void {
    this.stopped = false
    void this.tick()
  }

  stop(): void {
    this.stopped = true
    if (this.timer) clearTimeout(this.timer)
  }

  cyclePlayer(delta: number): void {
    this.builds.selectPlayer(this.builds.getSelected() + delta)
    void this.refresh()
  }

  /** Recalcula já (ex.: a nota mudou). */
  async refresh(): Promise<void> {
    const data = await this.live.allGameData()
    await this.update(data)
  }

  private async tick(): Promise<void> {
    if (this.stopped) return
    try {
      await this.refresh()
    } catch {
      // A partida pode fechar no meio de uma leitura.
    }
    if (this.stopped) return
    this.timer = setTimeout(() => void this.tick(), this.inGame ? POLL_IN_GAME_MS : POLL_IDLE_MS)
  }

  private emit(s: OverlayState | null): void {
    this.state = s
    this.onState(s)
  }

  async update(data: LiveGameData | null): Promise<void> {
    const wasInGame = this.inGame
    // Só Summoner's Rift faz sentido (builds e rotas); ARAM e afins ficam de fora.
    if (!data || (data.gameData?.mapNumber && data.gameData.mapNumber !== 11)) {
      if (wasInGame) {
        this.inGame = false
        this.warned = false
        this.log('partida terminou')
        this.matchupCache.clear()
        this.emit(null)
        this.onGame(false)
      }
      return
    }
    // Partida detectada: avisa já (registra o atalho), mesmo antes de ter tudo calculado.
    if (!wasInGame) {
      this.inGame = true
      this.log('partida detectada')
      this.onGame(true)
    }
    const sd = await this.getStatic()
    const champs = this.getChampions()
    const players = data.allPlayers ?? []
    const locked = this.builds.lastLocked
    const me = sd ? findMe(data, champs, locked?.championKey ?? null) : null
    if (!sd || !me) {
      if (!this.warned) {
        this.warned = true
        this.log(!sd ? 'sem dados do patch ainda' : `jogador não identificado: active=${JSON.stringify(data.activePlayer?.riotId ?? data.activePlayer?.summonerName)} players=${JSON.stringify(players.map((p) => p.riotId ?? p.summonerName))}`)
      }
      this.emit(this.state ?? emptyState())
      return
    }
    const myChamp = findChampion(me, champs)
    const myLane: Lane | null = laneOf(me) ?? (locked && locked.championKey === myChamp?.key ? locked.lane : null)
    const opponent = myLane ? (players.find((p) => p.team !== me.team && laneOf(p) === myLane) ?? null) : null
    const enemyChamp = opponent ? findChampion(opponent, champs) : null

    // Build do Mono selecionado: busca em segundo plano, sem travar o overlay.
    let builds = this.builds.getBuilds()
    if (myChamp && (builds?.championKey !== myChamp.key || builds.lane !== myLane)) {
      void this.builds.load(myChamp.key, myLane).then(() => this.refresh().catch(() => undefined))
      builds = null
    }
    const player = builds ? this.builds.selectedPlayer() : null
    const build = player?.build ?? null

    const owned = me.items.map((i) => i.itemID)
    const currentGold = Math.floor(data.activePlayer?.currentGold ?? 0)
    const nextId = build?.coreItems.find((id) => !owned.includes(id)) ?? null
    const nextItem = nextId ? { id: nextId, missing: Math.max(0, (sd.items[String(nextId)]?.gold ?? 0) - currentGold) } : null

    const abilities = data.activePlayer?.abilities ?? {}
    const abilityLevels: Record<string, number> = {}
    for (const k of ['Q', 'W', 'E', 'R']) abilityLevels[k] = abilities[k]?.abilityLevel ?? 0
    const level = data.activePlayer?.level ?? me.level
    const spent = Object.values(abilityLevels).reduce((a, b) => a + b, 0)
    const nextSkill = build?.skillOrder[spent] ?? null

    const threats = buildThreats(data, champs, sd, locked?.championKey ?? null)
    const situational = recommendSituational(threats, myChamp, build?.situational ?? [], owned, sd)

    const completed = (p: LivePlayer) => p.items.filter((i) => isCompletedItem(i.itemID, sd) && !sd.items[String(i.itemID)]?.tags.includes('Boots')).length
    const powerSpike = powerSpikeLine(
      completed(me),
      level,
      opponent && enemyChamp ? { name: enemyChamp.name, level: opponent.level, completed: completed(opponent) } : null,
    )

    const wr = myChamp && enemyChamp && myLane ? await this.matchupWr(myChamp, enemyChamp.key, myLane) : null
    const noteKey = myChamp && enemyChamp ? `${myChamp.key}:${enemyChamp.key}` : null

    const state: OverlayState = {
      inGame: true,
      gameTime: Math.floor(data.gameData?.gameTime ?? 0),
      myChampionKey: myChamp?.key ?? null,
      myLane,
      enemyKey: enemyChamp?.key ?? null,
      verdict: classifyMatchup(wr),
      matchupWr: wr,
      players: (builds?.players ?? []).map((p) => ({ id: p.id, label: `${p.alias ?? p.name} (${p.region} • ${tierLabel(p.tier)})` })),
      playerIndex: this.builds.getSelected(),
      build,
      owned,
      currentGold,
      nextItem,
      level,
      abilityLevels,
      nextSkill,
      powerSpike,
      laneGold: opponent ? { me: estimateGold(me, sd), enemy: estimateGold(opponent, sd) } : null,
      threats,
      situational,
      note: noteKey ? (this.getNotes()[noteKey] ?? '') : '',
      // Quem decide é a janela (main): completo ou faixa compacta.
      compact: false,
    }
    this.emit(state)
  }

  private async matchupWr(me: ChampionSummary, enemyKey: string, lane: Lane): Promise<number | null> {
    const k = `${me.key}:${enemyKey}:${lane}`
    if (this.matchupCache.has(k)) return this.matchupCache.get(k)!
    this.matchupCache.set(k, null)
    const table = await this.stats.counters(lolalyticsSlug(me.id), lane, lane).catch(() => null)
    const e = table?.vs[enemyKey]
    const wr = table && e ? Math.round(normalizeWr(e.vsWr, table.avgWr) * 10) / 10 : null
    this.matchupCache.set(k, wr)
    return wr
  }
}

export function tierLabel(tier: string): string {
  const map: Record<string, string> = {
    CHALLENGER: 'Desafiante',
    GRANDMASTER: 'Grão-Mestre',
    MASTER: 'Mestre',
    DIAMOND: 'Diamante',
    EMERALD: 'Esmeralda',
    PLATINUM: 'Platina',
  }
  return map[tier] ?? tier
}

function emptyState(): OverlayState {
  return {
    inGame: true, gameTime: 0, myChampionKey: null, myLane: null, enemyKey: null, verdict: 'UNKNOWN', matchupWr: null,
    players: [], playerIndex: 0, build: null, owned: [], currentGold: 0, nextItem: null, level: 1, abilityLevels: {},
    nextSkill: null, powerSpike: null, laneGold: null, threats: [], situational: [], note: '', compact: false,
  }
}
