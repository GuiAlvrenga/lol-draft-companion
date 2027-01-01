import { skillProgress } from '../../shared/skills'
import type { ChampionSummary, DraftSlot, DraftState, Lane, MatchRecord, OtpBuild, OverlayState, StaticData } from '../../shared/types'
import { modeFromMap } from '../../shared/types'
import { adaptBuild } from './adaptBuild'
import { bonusStats, champGuide } from './champGuide'
import { traitsFor } from './championTraits'
import { apheliosWeapon, KAISA_DEFAULT_REQ } from '../../shared/championGuides'
import type { BuildService } from './buildService'
import { classifyMatchup } from './draftEngine'
import { lolalyticsSlug, normalizeWr, type MatchupStats } from './providers/matchupStats'
import { fightStyle } from './buyValue'
import { buildShopping, missingPrice, type Buyer } from './shopping'
import {
  buildThreats,
  buyAlert,
  enemyResists,
  estimateGold,
  laneSide,
  enemyCarry,
  botDuo,
  newEnemyItems,
  objectives,
  upcomingObjectives,
  itemGold,
  teamGold,
  findChampion,
  findMe,
  isCompletedItem,
  laneOf,
  powerSpikeLine,
  answerThreats,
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
  private enemyItems = new Map<string, Set<number>>()
  private alerts: { id: string; text: string; at: number }[] = []
  /** Último retrato da partida, para registrar no histórico quando ela acabar. */
  private last: { rec: Omit<MatchRecord, 'at' | 'win'>; result: boolean | null } | null = null
  /** Partida montada a partir da Seleção, para a tela de carregamento (antes da API ao vivo abrir). */
  private loading: LiveGameData | null = null
  /** A API ao vivo já respondeu nesta partida: daí em diante, nada de dados da Seleção. */
  private seenLive = false
  /** Retrato aos 10 minutos (CS, mortes e ouro em itens contra o oponente), para o pós-jogo. */
  private at10: { cs: number; deaths: number; goldDiff: number | null } | null = null

  /** Trocas da build que você desfez nesta partida. */
  private revertedSwaps = new Set<number>()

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
    private readonly opts: {
      itemAlerts?: () => boolean
      adaptBuild?: () => boolean
      csTarget?: () => number
      hasProfile?: (championKey: string) => boolean
      onMatchEnd?: (rec: MatchRecord) => void
      stackTargets?: () => Record<string, number[]>
      /** Requisitos de evolução da Kai'Sa (Data Dragon). */
      kaisaReq?: () => Promise<Partial<Record<'Q' | 'W' | 'E', number | null>>>
    } = {},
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

  /** Desfaz (ou refaz) uma troca da build adaptada. */
  toggleSwap(itemId: number): void {
    if (!this.revertedSwaps.delete(itemId)) this.revertedSwaps.add(itemId)
    void this.refresh().catch(() => undefined)
  }

  /**
   * Tela de carregamento: o cliente já está "em partida", mas a API ao vivo do
   * jogo só abre quando a partida carrega. Enquanto isso, o overlay usa o que
   * veio da Seleção de Campeões. null quando a partida acaba.
   */
  setLoading(data: LiveGameData | null): void {
    this.loading = data
    if (!data) this.seenLive = false
    void this.refresh().catch(() => undefined)
  }

  /** Recalcula já (ex.: a nota mudou). */
  async refresh(): Promise<void> {
    const live = await this.live.allGameData()
    if (live) this.seenLive = true
    const useLoading = !live && !this.seenLive && this.loading !== null
    await this.update(useLoading ? this.loading : live, useLoading)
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

  async update(data: LiveGameData | null, loading = false): Promise<void> {
    const wasInGame = this.inGame
    // Summoner's Rift, ARAM e Arena; outros modos ficam de fora.
    const mode = data ? modeFromMap(data.gameData?.mapNumber) : null
    if (!data || !mode) {
      if (wasInGame) {
        this.inGame = false
        this.warned = false
        this.log('partida terminou')
        const finished = this.last && this.last.rec.durationSec >= 300 ? { ...this.last.rec, at: Date.now(), win: this.last.result } : null
        this.last = null
        this.at10 = null
        this.enemyItems.clear()
        this.revertedSwaps.clear()
        this.alerts = []
        this.matchupCache.clear()
        this.emit(null)
        this.onGame(false)
        // Depois de fechar o overlay: salvar no histórico mexe nas configurações e não pode reabri-lo.
        if (finished) this.opts.onMatchEnd?.(finished)
      }
      return
    }
    // Partida detectada: avisa já (registra o atalho), mesmo antes de ter tudo calculado.
    if (!wasInGame) {
      this.inGame = true
      this.log(loading ? 'tela de carregamento: overlay com os dados da Seleção' : 'partida detectada')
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
    const sr = mode === 'SR'
    this.builds.setMode?.(mode)
    const myLane: Lane | null = !sr ? null : (laneOf(me) ?? (locked && locked.championKey === myChamp?.key ? locked.lane : null))
    const opponent = myLane ? (players.find((p) => p.team !== me.team && laneOf(p) === myLane) ?? null) : null
    const enemyChamp = opponent ? findChampion(opponent, champs) : null

    // Build do Mono selecionado: busca em segundo plano, sem travar o overlay.
    let builds = this.builds.getBuilds()
    if (myChamp && (builds?.championKey !== myChamp.key || builds.lane !== myLane)) {
      const want = { key: myChamp.key, lane: myLane }
      // Só recalcula se a build que chegou é a que falta (evita laço se o modo mudar no meio).
      void this.builds.load(want.key, want.lane).then((b) => {
        if (b.championKey === want.key && b.lane === want.lane) void this.refresh().catch(() => undefined)
      })
      builds = null
    }
    if (builds) this.builds.setOpponent?.(enemyChamp?.key ?? null)
    const player = builds ? this.builds.selectedPlayer() : null
    const owned = me.items.map((i) => i.itemID)

    // Build adaptada ao time inimigo (só em Summoner's Rift; dá para desligar).
    const base = player?.build ?? null
    const enemyChamps = players.filter((p) => p.team !== me.team).map((p) => findChampion(p, champs)).filter((c): c is ChampionSummary => !!c)
    const adapted =
      base && myChamp && sr && this.opts.adaptBuild?.() !== false
        ? adaptBuild({ build: base, me: myChamp, enemies: enemyChamps, owned, reverted: this.revertedSwaps, sd })
        : { build: base, swaps: [] }
    // Build sem ordem de skill (amostra pequena): usa a de outra build do mesmo campeão.
    const skillOrder = adapted.build?.skillOrder.length ? null : (builds?.players.find((p) => p.build?.skillOrder.length)?.build ?? null)
    const build = adapted.build && skillOrder ? { ...adapted.build, skillOrder: skillOrder.skillOrder, skillPriority: skillOrder.skillPriority } : adapted.build
    const currentGold = Math.floor(data.activePlayer?.currentGold ?? 0)
    const nextId = build?.coreItems.find((id) => !owned.includes(id)) ?? null
    const nextItem = nextId ? { id: nextId, missing: Math.max(0, missingPrice(nextId, owned, sd) - currentGold) } : null
    const buyer = loading || !myChamp ? null : this.buyer(data, me, myChamp, build, sd, build?.coreItems.filter((id) => !owned.includes(id))[1] ?? null)
    const shopping = build
      ? buildShopping({
          gameTime: data.gameData?.gameTime ?? 0,
          loading,
          // Na tela de carregamento a API ainda não abriu: todo mundo começa com 500 no Rift.
          gold: loading && sr ? 500 : currentGold,
          nextId,
          // Build sem item inicial (amostra pequena): usa o de outra build do mesmo campeão.
          startItems: build.startItems.length ? build.startItems : (builds?.players.find((p) => p.build?.startItems.length)?.build?.startItems ?? []),
          boots: build.boots,
          inventory: me.items.map((i) => ({ id: i.itemID, count: i.count ?? 1 })),
          sd,
          buyer,
        })
      : null

    const abilities = data.activePlayer?.abilities ?? {}
    const abilityLevels: Record<string, number> = {}
    for (const k of ['Q', 'W', 'E', 'R']) abilityLevels[k] = abilities[k]?.abilityLevel ?? 0
    const level = data.activePlayer?.level ?? me.level
    const nextIdx = build ? skillProgress(build.skillOrder, abilityLevels, level).next : null
    const nextSkill = build && nextIdx !== null ? build.skillOrder[nextIdx] : null

    const threats = buildThreats(data, champs, sd, locked?.championKey ?? null)
    const situational = recommendSituational(threats, myChamp, build?.situational ?? [], owned, sd).filter((s) => !build?.coreItems.includes(s.itemId))

    const completed = (p: LivePlayer) => p.items.filter((i) => isCompletedItem(i.itemID, sd) && !sd.items[String(i.itemID)]?.tags.includes('Boots')).length
    const powerSpike = powerSpikeLine(
      completed(me),
      level,
      opponent && enemyChamp ? { name: enemyChamp.name, level: opponent.level, completed: completed(opponent) } : null,
    )

    const wr = myChamp && enemyChamp && myLane ? await this.matchupWr(myChamp, enemyChamp.key, myLane) : null

    // Inimigos da partida: a build "Melhor vs comp" passa a considerar a comp real.
    const foes = players.filter((p) => p.team !== me.team).map((p) => ({ lane: p.position, key: findChampion(p, champs)?.key ?? '' }))
    this.builds.setEnemies?.(foes.map((f) => f.key), Object.fromEntries(foes.filter((f) => f.key && f.lane).map((f) => [f.lane, f.key])))

    const gameTime = Math.floor(data.gameData?.gameTime ?? 0)
    const now = Date.now()
    const fresh = loading ? [] : newEnemyItems(this.enemyItems, data, me, champs, sd)
    if (this.opts.itemAlerts?.()) for (const text of fresh) this.alerts.push({ id: `${now}-${text}`, text, at: now })
    this.alerts = this.alerts.filter((a) => now - a.at < 10_000).slice(-3)

    const gameEnd = data.events?.Events?.find((e) => e.EventName === 'GameEnd')
    const result = gameEnd?.Result ? gameEnd.Result === 'Win' : null
    const goldDiff = opponent ? itemGold(me, sd) - itemGold(opponent, sd) : null
    if (!loading && !this.at10 && gameTime >= 600) {
      this.at10 = { cs: me.scores.creepScore, deaths: me.scores.deaths, goldDiff }
    }
    if (myChamp && !loading) {
      this.last = {
        rec: {
          mode,
          cs10: this.at10?.cs ?? null,
          deaths10: this.at10?.deaths ?? null,
          goldDiff10: this.at10?.goldDiff ?? null,
          goldDiff,
          championKey: myChamp.key,
          lane: myLane,
          enemyKey: enemyChamp?.key ?? null,
          kills: me.scores.kills,
          deaths: me.scores.deaths,
          assists: me.scores.assists,
          cs: me.scores.creepScore,
          durationSec: gameTime,
          buildLabel: player ? (player.alias ?? player.name) : null,
          items: (me.items ?? []).map((it) => it.itemID).filter((id) => id > 0),
          allyKey: (() => {
            const partner = myLane === 'BOTTOM' ? 'UTILITY' : myLane === 'UTILITY' ? 'BOTTOM' : null
            const ally = partner ? players.find((p) => p !== me && p.team === me.team && laneOf(p) === partner) : undefined
            return ally ? (findChampion(ally, champs)?.key ?? null) : null
          })(),
        },
        result,
      }
    }
    const noteKey = myChamp && enemyChamp ? `${myChamp.key}:${enemyChamp.key}` : null

    const state: OverlayState = {
      inGame: true,
      loading,
      gameTime,
      myChampionKey: myChamp?.key ?? null,
      myLane,
      enemyKey: enemyChamp?.key ?? null,
      verdict: classifyMatchup(wr),
      matchupWr: wr,
      players: (builds?.players ?? []).map((p) => ({ id: p.id, label: buildLabel(p) })),
      playerIndex: this.builds.getSelected(),
      build,
      owned,
      currentGold,
      nextItem,
      shopping,
      swaps: adapted.swaps,
      level,
      abilityLevels,
      nextSkill,
      powerSpike,
      laneGold: opponent ? { me: estimateGold(me, sd), enemy: estimateGold(opponent, sd) } : null,
      threats: answerThreats(threats, myChamp, build, owned, sd),
      situational,
      note: noteKey ? (this.getNotes()[noteKey] ?? '') : '',
      // Quem decide é a janela (main): completo ou faixa compacta.
      compact: false,
      isDead: Boolean(me.isDead),
      lane: { me: laneSide(me, champs, sd), enemy: opponent ? laneSide(opponent, champs, sd) : null },
      cs: gameTime >= 60 ? { perMin: Math.round((me.scores.creepScore / (gameTime / 60)) * 10) / 10, target: this.opts.csTarget?.() ?? 7 } : null,
      // Enquanto faltam os itens iniciais, o aviso não manda gastar o ouro em outra peça.
      buyAlert: shopping?.kind === 'start' ? null : buyAlert(nextId, currentGold, owned, sd, buyer),
      teamGold: mode === 'ARENA' ? null : teamGold(data, me, sd),
      resists: enemyResists(data, me, champs, sd),
      objectives: sr ? objectives(data, me) : null,
      upcoming: sr && !loading ? upcomingObjectives(data, me) : null,
      mode,
      side: me.team === 'ORDER' ? 'BLUE' : me.team === 'CHAOS' ? 'RED' : null,
      lanePlan: sr ? (builds?.lanePlan ?? null) : null,
      enemyAdc: sr ? (() => {
        const adc = enemyCarry(data, me, champs)
        return adc ? laneSide(adc, champs, sd) : null
      })() : null,
      botDuo: sr ? botDuo(data, me, myLane, champs, sd) : null,
      alerts: this.alerts,
      profileActive: myChamp ? Boolean(this.opts.hasProfile?.(myChamp.key)) : false,
      champGuide: sr
        ? champGuide({
            championId: myChamp?.id ?? null,
            championKey: myChamp?.key ?? null,
            gameTime,
            level,
            stats: data.activePlayer?.championStats,
            qAbility: data.activePlayer?.abilities?.Q,
            sd,
            coreItems: build?.coreItems ?? [],
            kaisaReq: myChamp?.id === 'Kaisa' ? await this.kaisaReq() : undefined,
            stackOverrides: this.opts.stackTargets?.(),
          })
        : null,
    }
    this.emit(state)
  }

  private kaisaReqCache: Partial<Record<'Q' | 'W' | 'E', number | null>> | null = null

  private async kaisaReq(): Promise<Partial<Record<'Q' | 'W' | 'E', number | null>>> {
    if (!this.kaisaReqCache && this.opts.kaisaReq) this.kaisaReqCache = await this.opts.kaisaReq().catch(() => ({}))
    return this.kaisaReqCache ?? {}
  }

  /** Você agora, para escolher as peças pelo que mais ajuda. Sem os atributos do jogo, null (vale o preço). */
  private buyer(data: LiveGameData, me: LivePlayer, champ: ChampionSummary, build: OtpBuild | null, sd: StaticData, laterId: number | null): Buyer | null {
    const st = data.activePlayer?.championStats
    const base = sd.champStats?.[champ.key]
    if (!build || !base || !st?.attackDamage || !st.attackSpeed) return null
    const level = data.activePlayer?.level ?? me.level
    const bonus = bonusStats(st, level, base)
    const sum = (k: 'ad' | 'ap') => build.coreItems.reduce((a, id) => a + (sd.items[String(id)]?.stats?.[k] ?? 0), 0)
    const traits = traitsFor(champ)
    return {
      laterId,
      stats: { level, ad: st.attackDamage, bonusAd: bonus.ad, as: st.attackSpeed, baseAs: base.as, crit: st.critChance ?? 0, ap: bonus.ap, haste: st.abilityHaste ?? 0, hp: st.maxHealth ?? 1000 },
      style: fightStyle({
        championId: champ.id,
        marksman: champ.tags.includes('Marksman'),
        damage: traits.dmg,
        front: traits.front,
        apBuild: sum('ap') > sum('ad'),
        aphelios: champ.id === 'Aphelios' ? apheliosWeapon(data.activePlayer?.abilities?.Q) : null,
        kaisaNeedsAd: champ.id === 'Kaisa' && bonus.ad < KAISA_DEFAULT_REQ.Q,
      }),
      freeSlots: Math.max(0, 6 - me.items.filter((i) => !sd.items[String(i.itemID)]?.tags.includes('Trinket')).length),
    }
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

const LOADING_ME = 'voce#carregando'

/**
 * Monta uma "partida" com o que se sabe na Seleção de Campeões (campeões e
 * rotas), no mesmo formato da API ao vivo, para o overlay da tela de carregamento.
 */
export function loadingGameData(d: DraftState | null, champs: ChampionSummary[], mapNumber = 11): LiveGameData | null {
  if (!d?.myChampionKey) return null
  const byKey = new Map(champs.map((c) => [c.key, c]))
  const toPlayer = (slot: DraftSlot, team: 'ORDER' | 'CHAOS', i: number): LivePlayer | null => {
    const c = slot.championKey ? byKey.get(slot.championKey) : undefined
    if (!c) return null
    const riotId = slot.isMe ? LOADING_ME : `${team.toLowerCase()}${i}#carregando`
    return {
      championName: c.name,
      rawChampionName: `game_character_displayname_${c.id}`,
      riotId,
      summonerName: riotId,
      team,
      position: slot.lane ?? '',
      level: 1,
      items: [],
      scores: { kills: 0, deaths: 0, assists: 0, creepScore: 0 },
      isDead: false,
    }
  }
  const allies = d.allies.map((s, i) => toPlayer(s, 'ORDER', i))
  const enemies = d.enemies.map((s, i) => toPlayer(s, 'CHAOS', i))
  const allPlayers = [...allies, ...enemies].filter((p): p is LivePlayer => p !== null)
  if (!allPlayers.some((p) => p.riotId === LOADING_ME)) return null
  return {
    activePlayer: { riotId: LOADING_ME, summonerName: LOADING_ME, level: 1, currentGold: 0, abilities: {} },
    allPlayers,
    events: { Events: [] },
    gameData: { gameTime: 0, mapNumber, gameMode: mapNumber === 12 ? 'ARAM' : mapNumber === 30 ? 'CHERRY' : 'CLASSIC' },
  }
}

/** Nome curto da build para o seletor do overlay, com o tipo (Mono, Main, Mais popular…). */
export function buildLabel(p: { kind: string; name: string; alias: string | null; region: string; tier: string }): string {
  if (p.kind === 'Favorita') return `★ ${p.name}`
  if (p.kind === 'Vs oponente') return p.name
  if (p.kind === 'Mais popular') return `Mais popular (${p.region})`
  const who = p.alias ?? p.name
  return `${p.kind === 'Maior WR' ? 'Maior WR: ' : ''}${who} • ${p.kind === 'Maior WR' ? '' : `${p.kind} • `}${p.region} ${tierLabel(p.tier)}`.replace(/\s+/g, ' ').trim()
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
    isDead: false, lane: null, cs: null, buyAlert: null, teamGold: null, resists: null, objectives: null, alerts: [], profileActive: false,
  }
}
