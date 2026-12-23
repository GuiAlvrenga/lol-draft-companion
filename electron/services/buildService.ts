import type { ChampionBuilds, ChampionSummary, DraftState, FavoriteBuild, ImportResult, Lane, OtpBuild, OtpPlayer, Settings, StaticData } from '../../shared/types'
import { orderSpells } from '../../shared/types'
import { assembleBuilds } from './buildVariants'
import type { OtpBuilds } from './providers/otpBuilds'

/** O que a importação precisa do cliente do LoL (permite testar sem o cliente). */
export interface BuildImporter {
  connected: boolean
  getRegion(): Promise<string | null>
  importRunePage(name: string, page: NonNullable<OtpBuild['runes']>): Promise<void>
  setSpells(a: number, b: number): Promise<void>
  writeItemSet(championKey: string, title: string, blocks: { type: string; items: number[] }[]): Promise<void>
}

/**
 * Acompanha o campeão em foco no Draft (o seu pick ou o hover/recomendação),
 * busca os Top Monos dele e cuida da importação de runas, feitiços e Item Set.
 */
export class BuildService {
  private current: ChampionBuilds | null = null
  private selected = 0
  private wanted: string | null = null
  private autoImported = new Set<string>()
  private inflight: { id: string; promise: Promise<ChampionBuilds> } | null = null
  /** Players crus do DeepLoL (antes de juntar favorita/popular/maior WR). */
  private raw: OtpPlayer[] = []
  private enemyKeys: string[] = []
  private sd: StaticData | null = null
  /** Último campeão travado na Seleção (o overlay usa no jogo). */
  lastLocked: { championKey: string; lane: Lane | null } | null = null

  constructor(
    private readonly otp: OtpBuilds,
    private readonly lcu: BuildImporter,
    private readonly getChampions: () => ChampionSummary[],
    private readonly getSettings: () => Settings,
    private readonly onBuilds: (b: ChampionBuilds | null) => void,
    private readonly getFavorite: (championKey: string) => FavoriteBuild | null = () => null,
    private readonly getStatic: () => Promise<StaticData | null> = async () => null,
  ) {}

  /** Inimigos atuais (Draft ou partida): a build "Melhor vs comp" depende deles. */
  setEnemies(keys: string[]): void {
    const sorted = [...keys].filter(Boolean).sort()
    if (sorted.join(',') === this.enemyKeys.join(',')) return
    this.enemyKeys = sorted
    this.reassemble()
  }

  /** A favorita mudou: monta a lista de novo, mantendo a build selecionada. */
  reassemble(): void {
    if (!this.current || this.current.loading) return
    const prevId = this.selectedPlayer()?.id
    const players = this.assemble(this.current.championKey)
    this.current = { ...this.current, players }
    const idx = players.findIndex((p) => p.id === prevId)
    this.selected = idx >= 0 ? idx : 0
    this.onBuilds(this.current)
  }

  private assemble(championKey: string): OtpPlayer[] {
    const champs = this.getChampions()
    const enemies = this.enemyKeys.map((k) => champs.find((c) => c.key === k)).filter((c): c is ChampionSummary => !!c)
    return assembleBuilds(this.raw, this.getFavorite(championKey), enemies, this.sd)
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
    this.onBuilds(this.current)
  }

  selectedPlayer(): OtpPlayer | null {
    return this.current?.players[this.selected] ?? null
  }

  /** Chamado a cada atualização do Draft. */
  onDraft(state: DraftState | null): void {
    if (!state) {
      this.wanted = null
      this.autoImported.clear()
      return
    }
    this.setEnemies((state.enemies ?? []).map((e) => e.championKey ?? '').filter(Boolean))
    const key = state.myChampionKey ?? state.focus?.allyKey ?? null
    const lane = state.myLane
    if (key) void this.load(key, lane)

    const me = state.allies.find((a) => a.isMe)
    if (me?.championKey && !me.hover && !state.demo) {
      this.lastLocked = { championKey: me.championKey, lane }
      void this.maybeAutoImport(me.championKey, lane)
    }
  }

  /** Carrega (ou reaproveita) os Monos de um campeão. Chamadas simultâneas dividem a mesma busca. */
  load(championKey: string, lane: Lane | null): Promise<ChampionBuilds> {
    const id = `${championKey}:${lane ?? ''}`
    if (this.inflight?.id === id) return this.inflight.promise
    if (this.current && this.wanted === id && !this.current.loading && this.current.players.length) return Promise.resolve(this.current)
    this.wanted = id
    this.selected = 0
    this.raw = []
    // A favorita aparece na hora, antes de o DeepLoL responder.
    const fav = this.getFavorite(championKey)
    this.current = { championKey, lane, players: fav ? this.assemble(championKey) : [], loading: true, error: null }
    this.onBuilds(this.current)
    const promise = (async () => {
      const region = this.lcu.connected ? await this.lcu.getRegion().catch(() => null) : null
      const [players, sd] = await Promise.all([
        this.otp.topPlayers(championKey, lane, region, 10).catch(() => [] as OtpPlayer[]),
        this.getStatic().catch(() => null),
      ])
      if (sd) this.sd = sd
      const withBuild = players.filter((p) => p.build)
      if (this.wanted === id) this.raw = withBuild
      const list = this.wanted === id ? this.assemble(championKey) : withBuild
      const result: ChampionBuilds = {
        championKey,
        lane,
        players: list,
        loading: false,
        error: list.length ? null : (this.otp.lastError ?? 'Nenhum Mono encontrado para este campeão.'),
      }
      if (this.wanted === id) {
        this.current = result
        this.onBuilds(result)
      }
      return result
    })().finally(() => {
      if (this.inflight?.id === id) this.inflight = null
    })
    this.inflight = { id, promise }
    return promise
  }

  /** Importa runas + feitiços (+ Item Set, se ativado) do player selecionado. */
  async importSelected(options: { itemSet?: boolean } = {}): Promise<ImportResult> {
    const builds = this.current
    const player = this.selectedPlayer()
    if (!builds || !player?.build) return { ok: false, applied: [], message: 'Nenhuma build carregada.' }
    if (!this.lcu.connected) return { ok: false, applied: [], message: 'O cliente do LoL não está conectado.' }
    return this.apply(builds.championKey, player, options.itemSet ?? true)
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
        .writeItemSet(championKey, `${champName} • ${player.name} (Draft Companion)`, itemSetBlocks(build))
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
    if (s.autoImportRunes) await this.apply(championKey, player, s.itemSetInShop)
    else await this.lcu.writeItemSet(championKey, `${championKey} • ${player.name}`, itemSetBlocks(player.build)).catch(() => undefined)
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
  ]
}
