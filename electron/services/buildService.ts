import type { BuildStyle, BuildStyleId, ChampionBuilds, ChampionSummary, DraftState, FavoriteBuild, GameMode, ImportResult, Lane, LanePlan, OtpBuild, OtpPlayer, Settings, StaticData } from '../../shared/types'
import { orderSpells } from '../../shared/types'
import { adviseStyles, buildStyles } from './buildStyles'
import { assembleBuilds } from './buildVariants'
import { traitsFor } from './championTraits'
import { aramPlayers, arenaPlayers, buildLanePlan, matchupPlayer } from './lolaBuild'
import type { OtpBuilds } from './providers/otpBuilds'
import { lolalyticsSlug, normalizeWr, type MatchupStats } from './providers/matchupStats'

/** O que a importação precisa do cliente do LoL (permite testar sem o cliente). */
export interface BuildImporter {
  connected: boolean
  getRegion(): Promise<string | null>
  importRunePage(name: string, page: NonNullable<OtpBuild['runes']>): Promise<void>
  setSpells(a: number, b: number): Promise<void>
  writeItemSet(championKey: string, title: string, blocks: { type: string; items: number[] }[], mapId?: number): Promise<void>
}

const MAP_OF_MODE: Record<GameMode, number> = { SR: 11, ARAM: 12, ARENA: 30 }

/**
 * Acompanha o campeão em foco no Draft (o seu pick ou o hover/recomendação),
 * busca os Top Monos dele e cuida da importação de runas, feitiços e Item Set.
 */
export class BuildService {
  private current: ChampionBuilds | null = null
  private selected = 0
  /**
   * A build que você escolheu (ou que já foi importada para o jogo) neste campeão.
   * Enquanto ela existir, nada troca a seleção sozinho: nem a build "Vs oponente"
   * que chega depois, nem recarregar as builds na partida.
   */
  private pinned: { championKey: string; player: OtpPlayer } | null = null
  private inDraft = false
  private wanted: string | null = null
  private autoImported = new Set<string>()
  private inflight: { id: string; promise: Promise<ChampionBuilds> } | null = null
  /** Players crus do DeepLoL (antes de juntar favorita/popular/maior WR). */
  private raw: OtpPlayer[] = []
  private enemyKeys: string[] = []
  private sd: StaticData | null = null
  /** Último campeão travado na Seleção (o overlay usa no jogo). */
  lastLocked: { championKey: string; lane: Lane | null } | null = null
  /** Modo da Seleção/partida atual (ARAM e Arena usam builds próprias). */
  private mode: GameMode = 'SR'
  /** Oponente de rota e o que veio da página de matchup. */
  private opponent: string | null = null
  private vsPlayer: OtpPlayer | null = null
  private lanePlan: LanePlan | null = null
  private matchupWanted: string | null = null
  private styles: BuildStyle[] = []
  /** Seleção de verdade acontecendo agora (não simulada). */
  private selecting = false

  constructor(
    private readonly otp: OtpBuilds,
    private readonly lcu: BuildImporter,
    private readonly getChampions: () => ChampionSummary[],
    private readonly getSettings: () => Settings,
    private readonly onBuilds: (b: ChampionBuilds | null) => void,
    private readonly getFavorite: (championKey: string) => FavoriteBuild | null = () => null,
    private readonly getStatic: () => Promise<StaticData | null> = async () => null,
    private readonly lola: Pick<MatchupStats, 'matchup' | 'aram' | 'arena' | 'counters'> | null = null,
    private readonly getStyle: (championKey: string) => BuildStyleId | null = () => null,
  ) {}

  /** Modo da partida (vem do mapa da Seleção/partida). Trocar de modo recarrega as builds. */
  setMode(mode: GameMode): void {
    if (mode === this.mode) return
    this.mode = mode
    this.wanted = null
    this.setOpponent(null)
  }

  getMode(): GameMode {
    return this.mode
  }

  /** Oponente de rota (Seleção ou partida): habilita a build "Vs oponente" e o plano da lane. */
  setOpponent(enemyKey: string | null): void {
    const key = this.mode === 'SR' ? enemyKey : null
    if (key === this.opponent) return
    this.opponent = key
    this.vsPlayer = null
    this.lanePlan = null
    this.matchupWanted = null
    if (this.current) {
      this.current = { ...this.current, opponentKey: key, lanePlan: null }
      this.reassemble()
    }
    void this.loadMatchup()
  }

  private async loadMatchup(): Promise<void> {
    const cur = this.current
    const enemyKey = this.opponent
    if (!this.lola || !cur || !enemyKey || !cur.lane || this.mode !== 'SR') return
    const champs = this.getChampions()
    const me = champs.find((c) => c.key === cur.championKey)
    const enemy = champs.find((c) => c.key === enemyKey)
    if (!me || !enemy) return
    const id = `${me.key}:${enemy.key}:${cur.lane}`
    if (this.matchupWanted === id) return
    this.matchupWanted = id
    const lane = cur.lane
    const [mine, theirs, table, sd] = await Promise.all([
      this.lola.matchup(lolalyticsSlug(me.id), lane, lolalyticsSlug(enemy.id)).catch(() => null),
      this.lola.matchup(lolalyticsSlug(enemy.id), lane, lolalyticsSlug(me.id)).catch(() => null),
      this.lola.counters(lolalyticsSlug(me.id), lane, lane).catch(() => null),
      this.getStatic().catch(() => null),
    ])
    if (this.matchupWanted !== id || !this.current || this.current.championKey !== me.key) return
    if (sd) this.sd = sd
    const e = table?.vs[enemy.key]
    const matchupWr = table && e ? Math.round(normalizeWr(e.vsWr, table.avgWr) * 10) / 10 : null
    this.vsPlayer = matchupPlayer(mine, enemy.name, this.sd)
    this.lanePlan = mine
      ? buildLanePlan({
          enemyKey: enemy.key,
          enemyName: enemy.name,
          mine,
          theirs,
          matchupWr,
          myBuild: this.vsPlayer?.build ?? this.raw[0]?.build ?? null,
          myTraits: traitsFor(me),
          enemyTraits: traitsFor(enemy),
          sd: this.sd,
        })
      : null
    this.current = { ...this.current, opponentKey: enemy.key, lanePlan: this.lanePlan }
    this.reassemble(true)
  }

  /** Inimigos atuais (Draft ou partida): a build "Melhor vs comp" depende deles. */
  setEnemies(keys: string[]): void {
    const sorted = [...keys].filter(Boolean).sort()
    if (sorted.join(',') === this.enemyKeys.join(',')) return
    this.enemyKeys = sorted
    this.reassemble()
  }

  /**
   * A favorita (ou a build vs oponente) mudou: monta a lista de novo, mantendo a
   * build selecionada. Com `preferVs`, a build "Vs oponente" que acabou de chegar
   * vira a selecionada se você ainda não escolheu nem importou nenhuma.
   */
  reassemble(preferVs = false): void {
    if (!this.current || this.current.loading) return
    const prevIdx = this.selected
    const prevId = this.selectedPlayer()?.id
    const players = this.assemble(this.current.championKey)
    this.current = { ...this.current, players, styles: this.styles }
    const pin = this.pinnedIndex(this.current.championKey, players)
    const idx = players.findIndex((p) => p.id === prevId)
    const vsIdx = players.findIndex((p) => p.id === 'vs')
    this.selected = pin >= 0 ? pin : preferVs && vsIdx >= 0 && prevIdx === 0 && prevId !== 'favorite' ? vsIdx : idx >= 0 ? idx : 0
    this.onBuilds(this.current)
  }

  private pinnedIndex(championKey: string, players: OtpPlayer[]): number {
    return this.pinned?.championKey === championKey ? players.findIndex((p) => p.id === this.pinned!.player.id) : -1
  }

  private pin(championKey: string, player: OtpPlayer | null): void {
    if (player) this.pinned = { championKey, player }
  }

  private assemble(championKey: string): OtpPlayer[] {
    const list = this.assembleList(championKey)
    const pin = this.pinned?.championKey === championKey ? this.pinned.player : null
    // A rota mudou na partida e o player escolhido não está na lista nova: a build dele continua valendo.
    if (pin && this.mode === 'SR' && !['Favorita', 'Vs oponente', 'Estilo'].includes(pin.kind) && !list.some((p) => p.id === pin.id)) list.push(pin)
    return list
  }

  private assembleList(championKey: string): OtpPlayer[] {
    this.styles = []
    const champs = this.getChampions()
    const fav = this.getFavorite(championKey)
    if (this.mode !== 'SR') {
      // ARAM/Arena: as builds já vêm agregadas do Lolalytics.
      return [...assembleBuilds([], fav, [], this.sd), ...this.raw]
    }
    const enemies = this.enemyKeys.map((k) => champs.find((c) => c.key === k)).filter((c): c is ChampionSummary => !!c)
    const list = assembleBuilds(this.raw, fav, enemies, this.sd)
    if (this.vsPlayer) list.splice(fav ? 1 : 0, 0, this.vsPlayer)
    const champ = champs.find((c) => c.key === championKey)
    const found = champ ? buildStyles(this.raw, champ, this.sd) : { styles: [], players: [] }
    this.styles = adviseStyles(found.styles, enemies)
    list.push(...found.players)
    // As variantes só servem para achar os estilos: não vão para a interface.
    return list.map(({ variants: _v, ...p }) => p)
  }

  /** Salva (ou remove, se já for) a build da posição como favorita do campeão. */
  favoritePayload(index: number): { championKey: string; fav: FavoriteBuild | null } | null {
    const b = this.current
    const p = b?.players[index]
    if (!b || !p?.build) return null
    if (p.kind === 'Favorita') return { championKey: b.championKey, fav: null }
    const label = p.kind === 'Mais popular' || p.kind === 'Maior WR' ? `${p.kind}${p.kind === 'Maior WR' ? ` (${p.alias ?? p.name})` : ''}` : (p.alias ?? p.name)
    return { championKey: b.championKey, fav: { label, build: p.build, savedAt: Date.now() } }
  }

  getBuilds(): ChampionBuilds | null {
    return this.current
  }

  getSelected(): number {
    return this.selected
  }

  selectPlayer(index: number): void {
    const n = this.current?.players.length ?? 0
    if (n === 0) return
    this.selected = ((index % n) + n) % n
    this.pin(this.current!.championKey, this.selectedPlayer())
    this.onBuilds(this.current)
  }

  selectedPlayer(): OtpPlayer | null {
    return this.current?.players[this.selected] ?? null
  }

  /** Escolhe o estilo. Se o campeão já está travado, runas e loja acompanham (se a importação automática estiver ligada). */
  async chooseStyle(id: BuildStyleId): Promise<void> {
    const cur = this.current
    const idx = cur?.players.findIndex((p) => p.id === `style-${id}`) ?? -1
    if (!cur || idx < 0) return
    this.selectPlayer(idx)
    const s = this.getSettings()
    if (this.selecting && this.lcu.connected && this.lastLocked?.championKey === cur.championKey && (s.autoImportRunes || s.itemSetInShop)) {
      await this.autoApply(cur.championKey, cur.players[idx])
    }
  }

  /** Chamado a cada atualização do Draft. */
  onDraft(state: DraftState | null): void {
    if (!state) {
      this.wanted = null
      this.selecting = false
      this.inDraft = false
      this.autoImported.clear()
      return
    }
    // Seleção nova: a escolha da partida anterior não vale mais.
    if (!this.inDraft) this.pinned = null
    this.inDraft = true
    this.selecting = !state.demo
    this.setEnemies((state.enemies ?? []).map((e) => e.championKey ?? '').filter(Boolean))
    if (state.mode) this.setMode(state.mode)
    const key = state.myChampionKey ?? state.focus?.allyKey ?? null
    const lane = state.myLane
    if (key) void this.load(key, lane)
    // Só o oponente travado (hover do inimigo não aparece para você).
    const opp = (state.enemies ?? []).find((e) => e.isLaneOpponent && e.championKey && !e.hover)
    this.setOpponent(opp?.championKey ?? null)

    const me = state.allies.find((a) => a.isMe)
    if (me?.championKey && !me.hover && !state.demo) {
      this.lastLocked = { championKey: me.championKey, lane }
      void this.maybeAutoImport(me.championKey, lane)
    }
  }

  /** Carrega (ou reaproveita) os Monos de um campeão. Chamadas simultâneas dividem a mesma busca. */
  load(championKey: string, lane: Lane | null): Promise<ChampionBuilds> {
    const mode = this.mode
    if (mode !== 'SR') lane = null
    const id = `${mode}:${championKey}:${lane ?? ''}`
    if (this.inflight?.id === id) return this.inflight.promise
    if (this.current && this.wanted === id && !this.current.loading && this.current.players.length) return Promise.resolve(this.current)
    this.wanted = id
    this.selected = 0
    this.raw = []
    this.styles = []
    this.vsPlayer = null
    this.lanePlan = null
    this.matchupWanted = null
    // A favorita aparece na hora, antes de o DeepLoL responder.
    const fav = this.getFavorite(championKey)
    this.current = { championKey, lane, players: fav ? this.assemble(championKey) : [], loading: true, error: null, mode, opponentKey: this.opponent, lanePlan: null }
    this.onBuilds(this.current)
    const promise = (async () => {
      const sd = await this.getStatic().catch(() => null)
      if (sd) this.sd = sd
      const players = await this.fetchPlayers(championKey, lane, mode)
      const withBuild = players.filter((p) => p.build)
      if (this.wanted === id) this.raw = withBuild
      const list = this.wanted === id ? this.assemble(championKey) : withBuild
      const empty = mode === 'SR' ? 'Nenhum Mono encontrado para este campeão.' : `Sem build de ${mode === 'ARAM' ? 'ARAM' : 'Arena'} para este campeão.`
      const result: ChampionBuilds = {
        championKey,
        lane,
        players: list,
        loading: false,
        error: list.length ? null : ((mode === 'SR' ? this.otp.lastError : null) ?? empty),
        mode,
        opponentKey: this.opponent,
        lanePlan: this.lanePlan,
        styles: this.wanted === id ? this.styles : [],
      }
      if (this.wanted === id) {
        // Estilo lembrado para este campeão: já começa nele.
        const style = this.getStyle(championKey)
        const styleIdx = style ? list.findIndex((p) => p.id === `style-${style}`) : -1
        const pin = this.pinnedIndex(championKey, list)
        if (pin >= 0) this.selected = pin
        else if (styleIdx >= 0) this.selected = styleIdx
        this.current = result
        this.onBuilds(result)
        void this.loadMatchup()
      }
      return result
    })().finally(() => {
      if (this.inflight?.id === id) this.inflight = null
    })
    this.inflight = { id, promise }
    return promise
  }

  private async fetchPlayers(championKey: string, lane: Lane | null, mode: GameMode): Promise<OtpPlayer[]> {
    if (mode !== 'SR') {
      const champ = this.getChampions().find((c) => c.key === championKey)
      if (!champ || !this.lola) return []
      const slug = lolalyticsSlug(champ.id)
      if (mode === 'ARAM') return aramPlayers(await this.lola.aram(slug).catch(() => null), this.sd)
      return arenaPlayers(await this.lola.arena(slug).catch(() => null))
    }
    const region = this.lcu.connected ? await this.lcu.getRegion().catch(() => null) : null
    return this.otp.topPlayers(championKey, lane, region, 10).catch(() => [] as OtpPlayer[])
  }

  /** Importa runas + feitiços (+ Item Set, se ativado) do player selecionado. */
  async importSelected(options: { itemSet?: boolean } = {}): Promise<ImportResult> {
    const builds = this.current
    const player = this.selectedPlayer()
    if (!builds || !player?.build) return { ok: false, applied: [], message: 'Nenhuma build carregada.' }
    if (!this.lcu.connected) return { ok: false, applied: [], message: 'O cliente do LoL não está conectado.' }
    this.pin(builds.championKey, player)
    return this.apply(builds.championKey, player, options.itemSet ?? true)
  }

  /** Importa a sua build favorita do campeão (página do campeão no Hub). */
  async importFavorite(championKey: string): Promise<ImportResult> {
    const fav = this.getFavorite(championKey)
    if (!fav) return { ok: false, applied: [], message: 'Nenhuma build favorita salva para esse campeão.' }
    if (!this.lcu.connected) return { ok: false, applied: [], message: 'O cliente do LoL não está conectado.' }
    const player = { id: 'favorite', kind: 'Favorita', name: fav.label, build: fav.build } as unknown as OtpPlayer
    return this.apply(championKey, player, true)
  }

  private async apply(championKey: string, player: OtpPlayer, itemSet: boolean): Promise<ImportResult> {
    const build = player.build!
    const champName = this.getChampions().find((c) => c.key === championKey)?.name ?? championKey
    const applied: string[] = []
    const errors: string[] = []

    if (build.runes) {
      await this.lcu
        .importRunePage(`DRAFT: ${champName}`, build.runes)
        .then(() => applied.push('Runas'))
        .catch((e: Error) => errors.push(`Runas (${e.message})`))
    }
    if (build.spells) {
      // Só funciona durante a Seleção de Campeões; fora dela o cliente recusa.
      const [d, f] = orderSpells(build.spells, this.getSettings().flashKey)
      await this.lcu
        .setSpells(d, f)
        .then(() => applied.push('Feitiços'))
        .catch(() => undefined)
    }
    if (itemSet) {
      await this.lcu
        .writeItemSet(championKey, `${champName} • ${player.name} (Draft Companion)`, itemSetBlocks(build), MAP_OF_MODE[this.mode])
        .then(() => applied.push('Item Set'))
        .catch((e: Error) => errors.push(`Item Set (${e.message})`))
    }
    const ok = applied.length > 0
    const message = ok
      ? `${applied.join(', ')} de ${player.name} aplicados.${errors.length ? ` Falhou: ${errors.join('; ')}.` : ''}`
      : `Não foi possível importar: ${errors.join('; ') || 'nada para aplicar'}.`
    return { ok, applied, message }
  }

  private async maybeAutoImport(championKey: string, lane: Lane | null): Promise<void> {
    const s = this.getSettings()
    if (!s.autoImportRunes && !s.itemSetInShop) return
    const id = `${championKey}:${lane ?? ''}`
    if (this.autoImported.has(id)) return
    this.autoImported.add(id)
    const builds = await this.load(championKey, lane)
    const player = builds.players[this.selected] ?? builds.players[0]
    if (!player?.build) return
    // O overlay segue a build que foi para o jogo.
    this.pin(championKey, player)
    await this.autoApply(championKey, player)
  }

  /** Aplica só o que está ligado nas configurações (runas e/ou loja). */
  private async autoApply(championKey: string, player: OtpPlayer): Promise<void> {
    const s = this.getSettings()
    if (!player.build) return
    if (s.autoImportRunes) await this.apply(championKey, player, s.itemSetInShop)
    else await this.lcu.writeItemSet(championKey, `${championKey} • ${player.name}`, itemSetBlocks(player.build), MAP_OF_MODE[this.mode]).catch(() => undefined)
  }

  /** Nova Seleção de Campeões: libera a importação automática de novo. */
  resetAuto(): void {
    this.autoImported.clear()
  }
}

export function itemSetBlocks(b: OtpBuild): { type: string; items: number[] }[] {
  return [
    { type: 'Início', items: b.startItems },
    { type: 'Core', items: [...(b.boots ? [b.boots] : []), ...b.coreItems] },
    { type: 'Situacionais', items: b.situational },
  ].filter((blk) => blk.items.length)
}
