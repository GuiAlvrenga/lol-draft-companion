import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import https from 'node:https'
import { join } from 'node:path'
import WebSocket from 'ws'
import type { GameflowPhase, LcuStatus, PersonalStats, RankSnapshot, RunePage } from '../../shared/types'
import type { LcuTimeline } from './matchDetail'
import { SR_QUEUES, type LcuGameDetail, type LcuGameSummary } from './matchImport'

/**
 * Cliente da LCU API (League Client Update).
 *
 * Descobre porta e senha do cliente pelo processo LeagueClientUx (linha de comando)
 * ou, se não achar, pelo arquivo `lockfile` na pasta de instalação. Depois abre o
 * WebSocket WAMP para receber eventos (fase do jogo, ready-check) em tempo real.
 *
 * Só conversa com o cliente em 127.0.0.1. Nada aqui toca no processo do jogo.
 */

export interface LcuCredentials {
  port: number
  password: string
  protocol: string
}

type Settings = { autoAccept: boolean; autoAcceptDelayMs: number; leagueInstallPath: string }

const RETRY_MS = 3000
const ACCEPT_RETRY_MS = 600

type ReadyCheck = { state: string; playerResponse: string }
const RUNE_PAGE_PREFIX = 'DRAFT'

function aggregate(items: number[]): [number, number][] {
  const m = new Map<number, number>()
  for (const i of items) m.set(i, (m.get(i) ?? 0) + 1)
  return [...m.entries()]
}

/** Lockfile: "LeagueClient:<pid>:<porta>:<senha>:<protocolo>" */
export function parseLockfile(content: string): LcuCredentials | null {
  const parts = content.trim().split(':')
  if (parts.length < 5) return null
  const port = Number(parts[2])
  if (!Number.isInteger(port) || port <= 0) return null
  return { port, password: parts[3], protocol: parts[4] }
}

/** Extrai porta, token e pasta de instalação da linha de comando do LeagueClientUx. */
export function parseCommandLine(cmd: string): (LcuCredentials & { installDir: string | null }) | null {
  const port = /--app-port=(\d+)/.exec(cmd)?.[1]
  const token = /--remoting-auth-token=([\w-]+)/.exec(cmd)?.[1]
  if (!port || !token) return null
  const dir = /--install-directory=(.+?)(?:"|\s--|$)/.exec(cmd)?.[1]?.trim() ?? null
  return { port: Number(port), password: token, protocol: 'https', installDir: dir }
}

function findClientCommandLine(): Promise<string | null> {
  return new Promise((resolve) => {
    if (process.platform === 'win32') {
      execFile(
        'powershell.exe',
        [
          '-NoProfile',
          '-NonInteractive',
          '-Command',
          "Get-CimInstance Win32_Process -Filter \"name='LeagueClientUx.exe'\" | Select-Object -ExpandProperty CommandLine",
        ],
        { windowsHide: true, timeout: 8000 },
        (err, stdout) => resolve(err ? null : stdout.trim() || null),
      )
    } else if (process.platform === 'darwin') {
      execFile('ps', ['-A', '-o', 'args'], { timeout: 5000 }, (err, stdout) => {
        if (err) return resolve(null)
        resolve(stdout.split('\n').find((l) => l.includes('LeagueClientUx') && l.includes('--app-port')) ?? null)
      })
    } else {
      resolve(null)
    }
  })
}

export async function discoverCredentials(installPath: string): Promise<LcuCredentials | null> {
  const cmd = await findClientCommandLine()
  const fromCmd = cmd ? parseCommandLine(cmd) : null
  if (fromCmd) return fromCmd

  try {
    return parseLockfile(await readFile(join(installPath, 'lockfile'), 'utf8'))
  } catch {
    return null
  }
}

type Summoner = { gameName: string; tagLine: string; profileIconId: number; puuid?: string }

function toSummoner(s: Summoner): NonNullable<LcuStatus['summoner']> {
  return { gameName: s.gameName, tagLine: s.tagLine, profileIconId: s.profileIconId, puuid: s.puuid || null }
}

export class LcuClient {
  private creds: LcuCredentials | null = null
  private ws: WebSocket | null = null
  private timer: NodeJS.Timeout | null = null
  private stopped = false
  private accepting = false
  private queueTimer: NodeJS.Timeout | null = null
  private region: string | null = null
  private status: LcuStatus = {
    connected: false,
    phase: null,
    summoner: null,
    region: null,
    latencyMs: null,
    lastAutoAcceptAt: null,
    error: null,
  }
  // O certificado da LCU é autoassinado pela Riot e só é usado em 127.0.0.1.
  private readonly agent = new https.Agent({ rejectUnauthorized: false, keepAlive: true })

  constructor(
    private readonly getSettings: () => Settings,
    private readonly onStatus: (s: LcuStatus) => void,
    /** Sessão da Seleção de Campeões (null quando ela termina). */
    private readonly onChampSelect: (session: unknown | null) => void = () => {},
    private readonly log: (msg: string) => void = () => {},
  ) {}

  start(): void {
    this.stopped = false
    void this.tryConnect()
  }

  stop(): void {
    this.stopped = true
    this.watchQueue(null)
    if (this.timer) clearTimeout(this.timer)
    this.ws?.close()
    this.ws = null
  }

  getStatus(): LcuStatus {
    return this.status
  }

  private setStatus(patch: Partial<LcuStatus>): void {
    this.status = { ...this.status, ...patch }
    this.onStatus(this.status)
  }

  private scheduleRetry(): void {
    if (this.stopped) return
    if (this.timer) clearTimeout(this.timer)
    this.timer = setTimeout(() => void this.tryConnect(), RETRY_MS)
  }

  private async tryConnect(): Promise<void> {
    if (this.stopped || this.ws) return
    const creds = await discoverCredentials(this.getSettings().leagueInstallPath)
    if (!creds) {
      if (this.status.connected || this.status.error) this.setStatus({ connected: false, phase: null, error: null })
      return this.scheduleRetry()
    }
    this.creds = creds

    try {
      // Confirma que a API responde antes de declarar conectado.
      await this.request('GET', '/riotclient/region-locale')
    } catch {
      return this.scheduleRetry()
    }
    this.openSocket(creds)
  }

  private openSocket(creds: LcuCredentials): void {
    const auth = Buffer.from(`riot:${creds.password}`).toString('base64')
    const ws = new WebSocket(`wss://127.0.0.1:${creds.port}/`, 'wamp', {
      headers: { Authorization: `Basic ${auth}` },
      rejectUnauthorized: false,
    })
    this.ws = ws

    ws.on('open', () => {
      // 5 = SUBSCRIBE no protocolo WAMP 1 usado pela LCU.
      ws.send(JSON.stringify([5, 'OnJsonApiEvent_lol-gameflow_v1_gameflow-phase']))
      ws.send(JSON.stringify([5, 'OnJsonApiEvent_lol-matchmaking_v1_ready-check']))
      ws.send(JSON.stringify([5, 'OnJsonApiEvent_lol-summoner_v1_current-summoner']))
      ws.send(JSON.stringify([5, 'OnJsonApiEvent_lol-champ-select_v1_session']))
      this.setStatus({ connected: true, error: null })
      void this.refreshInitialState()
    })

    ws.on('message', (raw) => {
      let msg: unknown
      try {
        msg = JSON.parse(raw.toString())
      } catch {
        return
      }
      // 8 = EVENT: [8, nomeDoEvento, { uri, eventType, data }]
      if (!Array.isArray(msg) || msg[0] !== 8 || !msg[2]) return
      const { uri, data, eventType } = msg[2] as { uri: string; data: unknown; eventType: string }
      this.handleEvent(uri, eventType, data)
    })

    const onDown = () => {
      if (this.ws !== ws) return
      this.ws = null
      this.creds = null
      this.watchQueue(null)
      this.setStatus({ connected: false, phase: null, summoner: null, latencyMs: null })
      this.onChampSelect(null)
      this.scheduleRetry()
    }
    ws.on('close', onDown)
    ws.on('error', onDown)
  }

  private async refreshInitialState(): Promise<void> {
    try {
      const [phase, summoner, region] = await Promise.all([
        this.request<GameflowPhase>('GET', '/lol-gameflow/v1/gameflow-phase'),
        this.request<Summoner>('GET', '/lol-summoner/v1/current-summoner').catch(() => null),
        this.request<{ region: string }>('GET', '/riotclient/region-locale').catch(() => null),
      ])
      this.setStatus({
        phase,
        summoner: summoner ? toSummoner(summoner) : null,
        region: region?.region ?? null,
      })
      this.watchQueue(phase)
      if (phase === 'ChampSelect') {
        const session = await this.request('GET', '/lol-champ-select/v1/session').catch(() => null)
        if (session) this.onChampSelect(session)
      }
      if (phase === 'ReadyCheck') {
        this.maybeAutoAccept()
      }
    } catch (e) {
      this.setStatus({ error: (e as Error).message })
    }
  }

  private handleEvent(uri: string, eventType: string, data: unknown): void {
    if (uri === '/lol-gameflow/v1/gameflow-phase') {
      this.phaseChanged((data as GameflowPhase) ?? null)
    } else if (uri === '/lol-champ-select/v1/session') {
      this.onChampSelect(eventType === 'Delete' ? null : (data ?? null))
    } else if (uri === '/lol-matchmaking/v1/ready-check' && eventType !== 'Delete' && data) {
      const rc = data as ReadyCheck
      if (rc.state === 'InProgress' && rc.playerResponse === 'None') this.maybeAutoAccept()
    } else if (uri === '/lol-summoner/v1/current-summoner' && data) {
      this.setStatus({ summoner: toSummoner(data as Summoner) })
    }
  }

  /**
   * Aceita a fila. Começa pelo evento do ready-check ou pela fase "ReadyCheck"
   * (o que chegar primeiro) e insiste até o cliente confirmar, porque o evento
   * pode se perder ou o cliente pode recusar a primeira tentativa.
   */
  private maybeAutoAccept(): void {
    if (this.accepting || !this.getSettings().autoAccept) return
    this.accepting = true
    void this.acceptLoop().finally(() => (this.accepting = false))
  }

  private async acceptLoop(): Promise<void> {
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
    const { autoAcceptDelayMs } = this.getSettings()
    if (autoAcceptDelayMs) await sleep(autoAcceptDelayMs)
    let posted = 0
    let lastError = ''
    // O ready-check dura uns 12 s.
    for (const until = Date.now() + 14_000; Date.now() < until && !this.stopped && this.getSettings().autoAccept; await sleep(ACCEPT_RETRY_MS)) {
      try {
        // Lê antes de cada tentativa: você pode ter recusado ou aceitado na mão.
        const now = await this.request<ReadyCheck | null>('GET', '/lol-matchmaking/v1/ready-check')
        if (now?.playerResponse === 'Declined') return this.log('fila: você recusou, não aceito')
        if (now?.playerResponse === 'Accepted') {
          if (posted) {
            this.setStatus({ lastAutoAcceptAt: Date.now(), error: null })
            this.log(`fila aceita (${posted} tentativa(s))`)
          }
          return
        }
        if (now?.state !== 'InProgress') {
          if (now?.state && now.state !== 'Invalid') return
          continue
        }
        posted++
        await this.request('POST', '/lol-matchmaking/v1/ready-check/accept')
      } catch (e) {
        const msg = (e as Error).message
        // 404 = o ready-check ainda não abriu ou já acabou.
        if (msg !== lastError) this.log(`aceitar fila: ${msg}`)
        lastError = msg
        if (posted && this.status.phase === 'ChampSelect') break
      }
    }
    if (posted && this.status.phase === 'ChampSelect') this.setStatus({ lastAutoAcceptAt: Date.now(), error: null })
    else if (lastError) this.setStatus({ error: `Auto-Accept falhou: ${lastError}` })
  }

  /**
   * Reserva para quando o aviso de mudança de fase não chega: com a fila rodando,
   * pergunta a fase ao cliente a cada 1,5 s.
   */
  private watchQueue(phase: GameflowPhase | null): void {
    if (this.queueTimer) clearInterval(this.queueTimer)
    this.queueTimer = null
    if (phase !== 'Lobby' && phase !== 'Matchmaking') return
    this.queueTimer = setInterval(() => {
      void this.request<GameflowPhase>('GET', '/lol-gameflow/v1/gameflow-phase')
        .then((p) => {
          if (p && p !== this.status.phase && this.queueTimer) this.phaseChanged(p)
        })
        .catch(() => undefined)
    }, 1500)
  }

  private phaseChanged(phase: GameflowPhase | null): void {
    this.setStatus({ phase })
    this.watchQueue(phase)
    if (phase === 'ReadyCheck') this.maybeAutoAccept()
    if (phase !== 'ChampSelect') this.onChampSelect(null)
  }

  // -------------------------------------------------------------------------
  // Importação de build (Fase 3)

  /**
   * Cria (ou atualiza) a página de runas "DRAFT: ..." e a deixa ativa.
   * Se não houver espaço para uma página nova, substitui a página atual editável.
   */
  async importRunePage(name: string, page: RunePage): Promise<void> {
    type Page = { id: number; name: string; isEditable: boolean; isDeletable: boolean; current: boolean }
    const pages = await this.request<Page[]>('GET', '/lol-perks/v1/pages')
    const body = { name: name.slice(0, 25), primaryStyleId: page.primaryStyleId, subStyleId: page.subStyleId, selectedPerkIds: page.selectedPerkIds, current: true }

    const ours = pages.find((p) => p.isEditable && p.name.startsWith(RUNE_PAGE_PREFIX))
    if (ours) {
      await this.request('DELETE', `/lol-perks/v1/pages/${ours.id}`)
    } else {
      const inv = await this.request<{ ownedPageCount: number }>('GET', '/lol-perks/v1/inventory').catch(() => null)
      const editable = pages.filter((p) => p.isDeletable)
      if (inv && editable.length >= inv.ownedPageCount) {
        const victim = editable.find((p) => p.current) ?? editable[0]
        if (victim) await this.request('DELETE', `/lol-perks/v1/pages/${victim.id}`)
      }
    }
    await this.request('POST', '/lol-perks/v1/pages', body)
  }

  /** Região da conta (ex.: "BR"), usada para buscar primeiro os Monos do seu servidor. */
  async getRegion(): Promise<string | null> {
    if (this.region) return this.region
    const r = await this.request<{ region?: string }>('GET', '/riotclient/region-locale').catch(() => null)
    this.region = r?.region ?? null
    return this.region
  }

  /** Mapa da partida atual (11 = Summoner's Rift); null se não der para saber. */
  async getGameMapId(): Promise<number | null> {
    const r = await this.request<{ map?: { id?: number } }>('GET', '/lol-gameflow/v1/session').catch(() => null)
    return typeof r?.map?.id === 'number' ? r.map.id : null
  }

  /** Fila da partida atual (420 = Solo/Duo, 440 = Flex); null se não der para saber. */
  async getQueueId(): Promise<number | null> {
    const r = await this.request<{ gameData?: { queue?: { id?: number } } }>('GET', '/lol-gameflow/v1/session').catch(() => null)
    return typeof r?.gameData?.queue?.id === 'number' ? r.gameData.queue.id : null
  }

  /** Elo atual na Solo/Duo e na Flex (com o total de partidas, para saber quando o PDL mudou). */
  async getRanked(): Promise<Record<'SOLO' | 'FLEX', (RankSnapshot & { games: number }) | null> | null> {
    const r = await this.request<{ queueMap?: Record<string, { tier?: string; division?: string; leaguePoints?: number; wins?: number; losses?: number }> }>(
      'GET',
      '/lol-ranked/v1/current-ranked-stats',
    ).catch(() => null)
    if (!r?.queueMap) return null
    const snap = (q?: { tier?: string; division?: string; leaguePoints?: number; wins?: number; losses?: number }) =>
      q?.tier && q.tier !== 'NONE' && q.tier !== ''
        ? { tier: q.tier, division: q.division ?? '', lp: Number(q.leaguePoints) || 0, games: (Number(q.wins) || 0) + (Number(q.losses) || 0) }
        : null
    return { SOLO: snap(r.queueMap.RANKED_SOLO_5x5), FLEX: snap(r.queueMap.RANKED_FLEX_SR) }
  }

  get connected(): boolean {
    return this.status.connected
  }

  /** Troca os feitiços na Seleção de Campeões. */
  async setSpells(spell1Id: number, spell2Id: number): Promise<void> {
    await this.request('PATCH', '/lol-champ-select/v1/session/my-selection', { spell1Id, spell2Id })
  }

  /** Grava um Item Set na loja do jogo para o campeão (substitui o anterior criado pelo app). */
  async writeItemSet(championKey: string, title: string, blocks: { type: string; items: number[] }[], mapId = 11): Promise<void> {
    const me = await this.request<{ summonerId: number }>('GET', '/lol-summoner/v1/current-summoner')
    const path = `/lol-item-sets/v1/item-sets/${me.summonerId}/sets`
    const current = await this.request<{ accountId?: number; itemSets: Record<string, unknown>[]; timestamp?: number }>('GET', path)
    // Um Item Set por campeão e por mapa (o de ARAM não apaga o de Summoner's Rift).
    const uid = mapId === 11 ? `draft-companion-${championKey}` : `draft-companion-${championKey}-${mapId}`
    const set = {
      uid,
      title: title.slice(0, 60),
      associatedChampions: [Number(championKey)],
      associatedMaps: [mapId],
      blocks: blocks
        .filter((b) => b.items.length)
        .map((b) => ({ type: b.type, items: aggregate(b.items).map(([id, count]) => ({ id: String(id), count })) })),
      map: 'any',
      mode: 'any',
      preferredItemSlots: [],
      sortrank: 0,
      startedFrom: 'blank',
      type: 'custom',
    }
    const itemSets = [...(current.itemSets ?? []).filter((s) => s.uid !== uid), set]
    await this.request('PUT', path, { ...current, itemSets, timestamp: Date.now() })
  }

  /** Vitórias/derrotas por campeão nas últimas ~100 partidas de Summoner's Rift. */
  async getPersonalStats(): Promise<PersonalStats> {
    if (!this.status.connected) return {}
    const stats: PersonalStats = {}
    type Match = { queueId: number; participants: { championId: number; stats: { win: boolean } }[] }
    for (let beg = 0; beg < 100; beg += 20) {
      const res = await this.request<{ games: { games: Match[] } }>(
        'GET',
        `/lol-match-history/v1/products/lol/current-summoner/matches?begIndex=${beg}&endIndex=${beg + 20}`,
      ).catch(() => null)
      const games = res?.games?.games ?? []
      for (const g of games) {
        const me = g.participants?.[0]
        if (!me || !SR_QUEUES.has(g.queueId)) continue
        const key = String(me.championId)
        const s = (stats[key] ??= { games: 0, wins: 0 })
        s.games++
        if (me.stats?.win) s.wins++
      }
      if (games.length < 20) break
    }
    return stats
  }

  /** Id da conta que está no cliente agora (perguntado na hora, porque você pode ter trocado de conta). */
  async getAccountId(): Promise<string | null> {
    const s = await this.request<Summoner>('GET', '/lol-summoner/v1/current-summoner').catch(() => null)
    return s?.puuid || null
  }

  /** Últimas ~60 partidas (resumo) e o detalhe de uma, para o seu histórico contra cada campeão. */
  async getRecentGames(limit = 60): Promise<LcuGameSummary[]> {
    const out: LcuGameSummary[] = []
    for (let beg = 0; beg < limit; beg += 20) {
      const res = await this.request<{ games?: { games?: LcuGameSummary[] } }>(
        'GET',
        `/lol-match-history/v1/products/lol/current-summoner/matches?begIndex=${beg}&endIndex=${beg + 20}`,
      ).catch(() => null)
      const games = res?.games?.games ?? []
      out.push(...games)
      if (games.length < 20) break
    }
    return out
  }

  getGameDetail(gameId: number): Promise<LcuGameDetail | null> {
    return this.request<LcuGameDetail>('GET', `/lol-match-history/v1/games/${Number(gameId)}`)
  }

  /** Minuto a minuto de uma partida (ouro de cada um e abates). */
  getGameTimeline(gameId: number): Promise<LcuTimeline | null> {
    return this.request<LcuTimeline>('GET', `/lol-match-history/v1/game-timelines/${Number(gameId)}`)
  }

  request<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
    const creds = this.creds
    if (!creds) return Promise.reject(new Error('LoL não conectado'))
    const payload = body === undefined ? undefined : JSON.stringify(body)
    const started = Date.now()

    return new Promise<T>((resolve, reject) => {
      const req = https.request(
        {
          host: '127.0.0.1',
          port: creds.port,
          path,
          method,
          agent: this.agent,
          timeout: 8000,
          headers: {
            Authorization: `Basic ${Buffer.from(`riot:${creds.password}`).toString('base64')}`,
            Accept: 'application/json',
            ...(payload ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } : {}),
          },
        },
        (res) => {
          const chunks: Buffer[] = []
          res.on('data', (c: Buffer) => chunks.push(c))
          res.on('end', () => {
            this.status.latencyMs = Date.now() - started
            const text = Buffer.concat(chunks).toString('utf8')
            if ((res.statusCode ?? 500) >= 400) return reject(new Error(`LCU ${res.statusCode} em ${path}`))
            if (!text) return resolve(undefined as T)
            try {
              resolve(JSON.parse(text) as T)
            } catch {
              resolve(text as T)
            }
          })
        },
      )
      req.on('timeout', () => req.destroy(new Error('Tempo esgotado falando com o cliente do LoL')))
      req.on('error', reject)
      if (payload) req.write(payload)
      req.end()
    })
  }
}
