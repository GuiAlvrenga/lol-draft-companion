import { app, BrowserWindow, globalShortcut, ipcMain, Menu, nativeImage, net, protocol, shell, Tray } from 'electron'
import { spawn } from 'node:child_process'
import { appendFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { BuildStyleId, DraftState, GameflowPhase, Lane, MatchRecord, OverlayState, PoolEntry, Settings, SystemStatus, WeeklyGoal } from '../shared/types'
import { LANES, modeFromMap, type RankSnapshot } from '../shared/types'
import { mergeMatches } from '../shared/personal'
import { lpDelta } from '../shared/rank'
import { APP_ICON_PNG, TRAY_ICON_PNG } from './icons'
import { OverlayWindow } from './overlayWindow'
import { BuildService } from './services/buildService'
import { DataDragon } from './services/dataDragon'
import { DraftService } from './services/draftService'
import { LcuClient } from './services/lcuClient'
import { LiveClientApi } from './services/liveClientApi'
import { LocalStore } from './services/localStore'
import { MatchDetails } from './services/matchDetail'
import { importMatches } from './services/matchImport'
import { PatchChanges } from './services/patchChanges'
import { ReplayApi, ReplayService } from './services/replay'
import { loadingGameData, OverlayService } from './services/overlayService'
import { lolalyticsSlug, MatchupStats } from './services/providers/matchupStats'
import { adcKeys, championIndex } from './services/championIndex'
import { buildChampionPage, mainLane } from './services/championPage'
import { MonoGames } from './services/providers/monoGames'
import { OtpBuilds } from './services/providers/otpBuilds'
import { runningVersion, Updater } from './services/updater'
import { FROM_TASK_ARG, HIDDEN_ARG, TASK_APP, WinSystem } from './services/winSystem'

// Protocolo dd:// serve imagens do Data Dragon com cache local em disco.
protocol.registerSchemesAsPrivileged([
  { scheme: 'dd', privileges: { standard: true, secure: true, supportFetchAPI: true } },
])

let mainWindow: BrowserWindow | null = null
let store: LocalStore
let lcu: LcuClient
let dataDragon: DataDragon
let matchupStats: MatchupStats
let draft: DraftService | undefined
let builds: BuildService
let overlay: OverlayService
let overlayWindow: OverlayWindow
let lastChampionCount = 0
let lastShortcut = ''
let updater: Updater
let win: WinSystem
let matchDetails: MatchDetails
let replay: ReplayService
let patchChanges: PatchChanges
let tray: Tray | null = null
let quitting = false
let trayHintShown = false
let systemStatus: SystemStatus = { windows: process.platform === 'win32', elevated: false, taskInstalled: false, busy: false, error: null }
/** Última Seleção de Campeões de verdade (não a simulação): alimenta o overlay da tela de carregamento. */
let lastDraft: DraftState | null = null
let lastPhase: GameflowPhase | null = null
let lcuWasConnected = false

/** Aberto escondido (ao entrar no Windows): só aparece quando o LoL abrir. */
const startHidden = process.argv.includes(HIDDEN_ARG)
/** Aberto pela tarefa do Windows (já como administrador): nunca se reabre de novo. */
const fromTask = process.argv.includes(FROM_TASK_ARG)
const isDev = Boolean(process.env.ELECTRON_RENDERER_URL)
/** Fases do cliente em que a partida já começou (inclui a tela de carregamento). */
const GAME_PHASES = new Set<GameflowPhase>(['GameStart', 'InProgress', 'Reconnect'])
/** Fila, Seleção e partida: hora em que o app não abre replay. */
const REPLAY_BUSY = new Set<GameflowPhase>(['Matchmaking', 'ReadyCheck', 'ChampSelect', ...GAME_PHASES])

// Só uma instância (o atalho global e a conexão com o cliente não podem duplicar).
const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  // A cópia aberta pode estar como administrador, e o Windows não deixa um app
  // comum pedir para ela aparecer. Pela tarefa, o pedido sai como administrador.
  if (process.platform === 'win32' && !fromTask && !isDev && !startHidden) {
    try {
      spawn('schtasks', ['/Run', '/TN', TASK_APP], { detached: true, stdio: 'ignore', windowsHide: true }).unref()
    } catch {
      // sem tarefa: a outra cópia já recebeu o pedido normal
    }
  }
  app.quit()
}
app.on('second-instance', (_e, argv) => {
  // Outra cópia aberta ao entrar no Windows não deve trazer a janela para frente.
  if (!argv.includes(HIDDEN_ARG)) showMain()
})

function showMain(): void {
  if (!mainWindow) {
    createMainWindow(true)
    return
  }
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
}

function setSystem(patch: Partial<SystemStatus>): void {
  systemStatus = { ...systemStatus, ...patch }
  send('system:status', systemStatus)
}

/** Ícone perto do relógio: o app continua rodando com a janela fechada e aparece quando o LoL abre. */
function createTray(): void {
  if (tray) return
  try {
    tray = new Tray(nativeImage.createFromDataURL(TRAY_ICON_PNG))
  } catch {
    tray = null
    return
  }
  tray.setToolTip('LoL Draft Companion')
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Abrir LoL Draft Companion', click: () => showMain() },
      { type: 'separator' },
      {
        label: 'Sair',
        click: () => {
          quitting = true
          app.quit()
        },
      },
    ]),
  )
  tray.on('click', () => showMain())
}

/**
 * Sem as tarefas do Windows, "abrir com o Windows" usa a entrada comum de
 * inicialização (sem administrador). Com as tarefas, quem abre é a tarefa.
 */
function syncLoginItem(): void {
  if (!win.windows || isDev) return
  const want = store.settings.startWithWindows && !systemStatus.taskInstalled
  try {
    app.setLoginItemSettings({ openAtLogin: want, path: process.execPath, args: [app.getAppPath(), HIDDEN_ARG], name: 'LoL Draft Companion' })
  } catch (e) {
    log(`inicialização com o Windows: ${(e as Error).message}`)
  }
}

/** Reabre o app pela tarefa (como administrador) e encerra esta cópia. */
async function relaunchElevated(): Promise<boolean> {
  globalShortcut.unregisterAll()
  app.releaseSingleInstanceLock()
  const ok = await win.runTask()
  if (ok) {
    log('reabrindo como administrador pela tarefa do Windows')
    quitting = true
    setTimeout(() => {
      // app.exit não passa pelo will-quit: tira o ícone da bandeja aqui para não ficar "fantasma".
      tray?.destroy()
      app.exit(0)
    }, 300)
    return true
  }
  app.requestSingleInstanceLock()
  log('não consegui abrir pela tarefa do Windows')
  return false
}

function onPhase(phase: GameflowPhase | null): void {
  if (phase === lastPhase) return
  const prev = lastPhase
  lastPhase = phase
  log(`fase do cliente: ${prev ?? '-'} -> ${phase ?? '-'}`)
  if (phase === 'ChampSelect' || phase === 'Lobby' || phase === 'Matchmaking' || phase === 'ReadyCheck') {
    // O modo (Summoner's Rift, ARAM ou Arena) vem do mapa da fila.
    void lcu.getGameMapId().then((map) => {
      const mode = modeFromMap(map)
      if (!mode) return
      draft?.setMode(mode)
      builds.setMode(mode)
    })
  }
  if (phase && GAME_PHASES.has(phase) && !(prev && GAME_PHASES.has(prev))) void snapshotRank()
  if (phase && GAME_PHASES.has(phase)) {
    const draftNow = lastDraft
    // Summoner's Rift, ARAM e Arena (outros modos ficam de fora).
    void lcu.getGameMapId().then((map) => {
      const mode = modeFromMap(map)
      if (!mode) return
      builds.setMode(mode)
      if (lastPhase && GAME_PHASES.has(lastPhase)) overlay.setLoading(loadingGameData(draftNow, dataDragon.getChampions(), map ?? 11))
    })
  } else if (prev && GAME_PHASES.has(prev)) {
    overlay.setLoading(null)
    // A Seleção era desta partida; a próxima traz a dela.
    lastDraft = null
  }
}

/** Elo antes da partida ranqueada (para calcular o PDL ganho/perdido no fim). */
let rankBefore: { queue: 'SOLO' | 'FLEX'; before: RankSnapshot & { games: number }; account: string | null } | null = null

async function snapshotRank(): Promise<void> {
  rankBefore = null
  const queueId = await lcu.getQueueId().catch(() => null)
  const queue = queueId === 420 ? 'SOLO' : queueId === 440 ? 'FLEX' : null
  if (!queue) return
  const ranked = await lcu.getRanked().catch(() => null)
  const before = ranked?.[queue]
  if (before) {
    rankBefore = { queue, before, account: currentAccount }
    log(`elo antes da partida: ${queue} ${before.tier} ${before.division} ${before.lp} PDL`)
  }
}

/** Página do campeão no Hub: junta o seu histórico com os dados do elo. */
async function championLanes() {
  const lists = await Promise.all(LANES.map((l) => matchupStats.laneList(l.id).catch(() => null)))
  return Object.fromEntries(LANES.map((l, i) => [l.id, lists[i]])) as Record<Lane, (typeof lists)[number]>
}

async function championPage(key: string, wanted: Lane | null) {
  const champs = await dataDragon.getChampions()
  const champ = champs.find((c) => c.key === key)
  if (!champ) return null
  const data = store.get()
  const matches = mergeMatches(data.history, data.imported)
  const entry = data.pool.find((e) => e.championKey === key)
  const lists = await championLanes()
  const eloLanes = championIndex(lists)[key]?.lanes.map((l) => l.lane) ?? []
  const lane: Lane | null = wanted ?? entry?.lanes[0] ?? mainLane(matches, key) ?? eloLanes[0] ?? null
  const slug = lolalyticsSlug(champ.id)
  const [overview, counters, team, sd] = await Promise.all([
    lane ? matchupStats.overview(slug, lane).catch(() => null) : null,
    lane ? matchupStats.counters(slug, lane, lane).catch(() => null) : null,
    lane ? matchupStats.team(slug, lane).catch(() => null) : null,
    dataDragon.getStatic(),
  ])
  return buildChampionPage({
    championKey: key,
    championId: champ.id,
    lane,
    poolLanes: entry?.lanes ?? [],
    eloLanes,
    adcKeys: lane === 'BOTTOM' ? adcKeys(lists.BOTTOM, champs) : undefined,
    matches,
    overview,
    counters,
    team,
    sd,
    csTarget: data.settings.csTarget,
    stackOverrides: data.settings.stackTargets,
    names: Object.fromEntries(champs.map((c) => [c.key, c.name])),
  })
}

let importing = false
let importAgain = false
/** Conta que está no cliente (continua valendo se o cliente fechar durante a partida). */
let currentAccount: string | null = null
let importedFor: string | null = null

/** Lê do cliente as suas partidas antigas, para o ban e o alerta já funcionarem sem esperar jogos novos. */
async function importHistory(): Promise<void> {
  if (importing) {
    importAgain = true
    return
  }
  importing = true
  try {
    const dist = await matchupStats.laneDistribution()
    const account = await lcu.getAccountId()
    const games = await lcu.getRecentGames()
    // Trocou de conta no meio da leitura: não dá para saber de quem são; a troca já pede outra leitura.
    if ((await lcu.getAccountId()) !== account) return
    if (account) store.tagAccount(games.map((g) => g.gameId), account)
    const { imported, importSince } = store.get()
    const recs = await importMatches({
      list: async () => games,
      detail: (id) => lcu.getGameDetail(id),
      dist,
      // Partidas lidas antes da 1.6 não têm dano nem visão: são lidas de novo uma vez.
      known: new Set(imported.filter((r) => r.vision !== undefined).map((r) => r.gameId ?? 0)),
      since: importSince,
    })
    store.addImported(account ? recs.map((r) => ({ ...r, account })) : recs)
    if (recs.length) log(`${recs.length} partidas antigas lidas do cliente`)
  } catch (e) {
    log(`histórico do cliente: ${(e as Error).message}`)
  } finally {
    importing = false
    if (importAgain) {
      importAgain = false
      void importHistory()
    }
  }
}

/** O cliente leva um tempo para ter a partida que acabou: tenta em 20 s, 1 min e 3 min. */
function importAfterMatch(at: number): void {
  const have = () => store.get().imported.some((r) => Math.abs(r.at - at) < 10 * 60_000)
  for (const ms of [20_000, 60_000, 180_000]) setTimeout(() => void (!have() && importHistory()), ms)
}

/** Itens que você usa: os das últimas 30 partidas e os das builds favoritas. */
function myItems(): number[] {
  const { history, imported, favorites } = store.get()
  const played = mergeMatches(history, imported).slice(0, 30).flatMap((m) => m.items ?? [])
  const favs = Object.values(favorites).flatMap((f) => [...(f.build.coreItems ?? []), ...(f.build.boots ? [f.build.boots].flat() : [])])
  return [...new Set([...played, ...favs])].filter((id) => Number.isInteger(id) && id > 0)
}

async function patchReport() {
  const version = dataDragon.getStatus().version
  if (!version) return null
  const pool = new Set(store.get().pool.map((e) => e.championKey))
  return patchChanges.report(version, dataDragon.getChampions().filter((c) => pool.has(c.key)), myItems()).catch((e: Error) => {
    log(`mudanças do patch: ${e.message}`)
    return null
  })
}

/** Depois da partida o PDL demora um pouco para atualizar: confere a cada 10 s por até 3 min. */
function trackLp(at: number, snap: NonNullable<typeof rankBefore>): void {
  let tries = 0
  const check = async () => {
    tries++
    // Trocou de conta depois da partida: o elo de agora é de outra conta.
    if (snap.account && (await lcu.getAccountId()) !== snap.account) {
      if (tries < 18) setTimeout(() => void check(), 10_000)
      return
    }
    const now = (await lcu.getRanked().catch(() => null))?.[snap.queue]
    const changed = now && (now.games !== snap.before.games || now.lp !== snap.before.lp || now.tier !== snap.before.tier || now.division !== snap.before.division)
    if (now && changed) {
      const after: RankSnapshot = { tier: now.tier, division: now.division, lp: now.lp }
      const before: RankSnapshot = { tier: snap.before.tier, division: snap.before.division, lp: snap.before.lp }
      const delta = lpDelta(before, after)
      store.updateHistory(at, { lp: { queue: snap.queue, before, after, delta } })
      log(`PDL depois da partida: ${delta ?? '?'} (${after.tier} ${after.division} ${after.lp})`)
      return
    }
    if (tries < 18) setTimeout(() => void check(), 10_000)
  }
  setTimeout(() => void check(), 5_000)
}

/** Log simples em %APPDATA%/LoL Draft Companion/overlay.log para diagnosticar o overlay. */
function log(msg: string): void {
  try {
    const file = join(app.getPath('userData'), 'overlay.log')
    try {
      if (statSync(file).size > 512 * 1024) writeFileSync(file, '')
    } catch {
      // ainda não existe
    }
    appendFileSync(file, `${new Date().toISOString()} ${msg}\n`)
  } catch {
    // sem log
  }
}

let inGameNow = false
function gameStatus() {
  return { inGame: inGameNow, shortcut: store.settings.overlayShortcut, shortcutOk: overlayWindow.shortcutOk, mode: overlayWindow.getMode() }
}

function sendOverlay(s: OverlayState | null): void {
  send('overlay:state', s ? { ...s, compact: overlayWindow.getMode() === 'compact' } : null)
}

function send(channel: string, payload: unknown): void {
  for (const w of BrowserWindow.getAllWindows()) w.webContents.send(channel, payload)
}

function createMainWindow(showOnReady = true): void {
  mainWindow = new BrowserWindow({
    icon: nativeImage.createFromDataURL(APP_ICON_PNG),
    width: 1360,
    height: 840,
    minWidth: 1100,
    minHeight: 680,
    frame: false,
    backgroundColor: '#121417',
    title: 'LoL Draft Companion',
    show: false,
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  })
  mainWindow.once('ready-to-show', () => {
    if (showOnReady) mainWindow?.show()
  })
  // Com a bandeja ligada, o X só esconde: o app segue esperando o LoL.
  mainWindow.on('close', (e) => {
    if (quitting || !tray || !store.settings.closeToTray) return
    e.preventDefault()
    mainWindow?.hide()
    if (!trayHintShown && process.platform === 'win32') {
      trayHintShown = true
      tray.displayBalloon({
        title: 'LoL Draft Companion continua aberto',
        content: 'Ele fica aqui perto do relógio e aparece quando o LoL abrir. Para fechar de vez: botão direito no ícone, Sair.',
        iconType: 'info',
      })
    }
  })
  mainWindow.on('closed', () => {
    mainWindow = null
    // O overlay é outra janela: fechar a principal encerra o app inteiro.
    app.quit()
  })

  // Links externos abrem no navegador, nunca dentro do app.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url)
    return { action: 'deny' }
  })
  mainWindow.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith(process.env.ELECTRON_RENDERER_URL ?? 'file://')) e.preventDefault()
  })

  if (process.env.ELECTRON_RENDERER_URL) void mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  else void mainWindow.loadFile(join(import.meta.dirname, '../renderer/index.html'))
}

function registerIpc(): void {
  ipcMain.on('window:minimize', (e) => BrowserWindow.fromWebContents(e.sender)?.minimize())
  ipcMain.on('window:toggleMaximize', (e) => {
    const w = BrowserWindow.fromWebContents(e.sender)
    if (w) w.isMaximized() ? w.unmaximize() : w.maximize()
  })
  ipcMain.on('window:close', (e) => BrowserWindow.fromWebContents(e.sender)?.close())

  ipcMain.handle('store:get', () => store.get())
  ipcMain.handle('store:setPool', (_e, pool: PoolEntry[]) => store.setPool(pool))
  ipcMain.handle('store:setSettings', (_e, patch: Partial<Settings>) => store.setSettings(patch))
  ipcMain.handle('store:setNote', (_e, key: string, text: string) => store.setNote(String(key), String(text)))

  ipcMain.handle('lcu:getStatus', () => lcu.getStatus())

  ipcMain.handle('draft:getState', () => draft!.getState())
  ipcMain.handle('draft:setEnemyLane', (_e, cellId: number, lane: Lane | null) => draft!.setEnemyLane(Number(cellId), lane))
  ipcMain.handle('draft:startDemo', () => draft!.startDemo())
  ipcMain.handle('draft:stopDemo', () => draft!.stopDemo())
  ipcMain.handle('stats:getPoolReference', () => draft!.poolReference())

  ipcMain.handle('builds:get', () => builds.getBuilds())
  ipcMain.handle('builds:getSelected', () => builds.getSelected())
  ipcMain.handle('builds:select', (_e, index: number) => builds.selectPlayer(Number(index)))
  ipcMain.handle('builds:chooseRune', (_e, index: number, keystone: number) => builds.chooseRune(Number(index), Number(keystone)))
  ipcMain.handle('builds:import', () => builds.importSelected({ itemSet: true }))
  ipcMain.handle('builds:toggleFavorite', (_e, index: number) => {
    const p = builds.favoritePayload(Number(index))
    if (p) store.setFavorite(p.championKey, p.fav)
  })
  ipcMain.handle('builds:chooseStyle', async (_e, id: BuildStyleId, remember: boolean) => {
    const key = builds.getBuilds()?.championKey
    if (!key) return
    store.setStyle(key, remember ? id : null)
    await builds.chooseStyle(id)
  })
  ipcMain.handle('overlay:toggleSwap', (_e, itemId: number) => overlay.toggleSwap(Number(itemId)))
  ipcMain.handle('store:setGoal', (_e, goal: Pick<WeeklyGoal, 'id' | 'target'> | null) => store.setGoal(goal))
  ipcMain.handle('match:getDetail', (_e, r: Pick<MatchRecord, 'gameId' | 'championKey' | 'enemyKey' | 'win'>) =>
    matchDetails.get(Number(r?.gameId), { championKey: String(r?.championKey), enemyKey: r?.enemyKey ? String(r.enemyKey) : null, win: r?.win ?? null }),
  )
  ipcMain.handle('match:openReplay', (_e, gameId: number, second: number) => replay.open(Number(gameId), Number(second) || 0))
  ipcMain.handle('match:replayApiEnabled', () => replay.isEnabled())
  ipcMain.handle('match:enableReplayApi', () => replay.enable())
  ipcMain.handle('data:getPatchReport', () => patchReport())
  ipcMain.handle('store:setMainAccount', (_e, id: string) => store.setMainAccount(String(id)))
  ipcMain.handle('store:clearHistory', () => store.clearHistory())
  ipcMain.handle('store:setChampionNote', (_e, key: string, text: string) => store.setChampionNote(String(key), String(text ?? '')))
  ipcMain.handle('store:setMatchStacks', (_e, at: number, stacks: number | null) => store.setMatchStacks(Number(at), stacks === null ? null : Number(stacks)))
  ipcMain.handle('champ:importFavorite', (_e, key: string) => builds.importFavorite(String(key)))
  ipcMain.handle('champ:getIndex', async () => championIndex(await championLanes()))
  ipcMain.handle('champ:getPage', (_e, key: string, lane: Lane | null) => championPage(String(key), lane ?? null))
  ipcMain.handle('system:getStatus', () => systemStatus)
  ipcMain.handle('system:enableAdmin', async () => {
    if (systemStatus.busy) return systemStatus
    setSystem({ busy: true, error: null })
    const r = await win.install()
    log(r.ok ? 'tarefas do Windows criadas' : `falha ao criar as tarefas: ${r.error}`)
    setSystem({ busy: false, error: r.error, taskInstalled: r.ok || systemStatus.taskInstalled })
    if (r.ok) {
      syncLoginItem()
      if (!systemStatus.elevated && !(await relaunchElevated())) setSystem({ error: 'As tarefas foram criadas, mas não consegui reabrir o app. Feche e abra pelo atalho.' })
    }
    return systemStatus
  })
  ipcMain.handle('updates:getStatus', () => updater.getStatus())
  ipcMain.handle('updates:check', () => updater.check())
  ipcMain.handle('updates:restart', () => {
    quitting = true
    tray?.destroy()
    app.relaunch()
    app.exit(0)
  })
  ipcMain.handle('overlay:zoom', (_e, delta: number) => {
    const next = Math.round((store.settings.overlayScale + (Number(delta) > 0 ? 0.1 : -0.1)) * 10) / 10
    store.setSettings({ overlayScale: next })
  })
  ipcMain.handle('overlay:saveProfile', () => {
    const key = overlay.getState()?.myChampionKey
    if (!key) return
    const s = store.settings
    store.setProfile(key, { blocks: s.overlayBlocks, positions: s.overlayPositions, savedAt: Date.now() })
  })
  ipcMain.handle('overlay:removeProfile', (_e, key: string) => store.setProfile(String(key), null))

  ipcMain.handle('overlay:getState', () => {
    const s = overlay.getState()
    return s ? { ...s, compact: overlayWindow.getMode() === 'compact' } : null
  })
  ipcMain.handle('overlay:setCompact', (_e, compact: boolean) => overlayWindow.setMode(compact ? 'compact' : 'full'))
  ipcMain.handle('overlay:cyclePlayer', (_e, delta: number) => overlay.cyclePlayer(Number(delta) < 0 ? -1 : 1))
  ipcMain.handle('overlay:hide', () => overlayWindow.toggle())
  ipcMain.handle('overlay:toggle', () => overlayWindow.toggle())
  ipcMain.handle('game:getStatus', () => gameStatus())
  ipcMain.on('overlay:interactive', (_e, v: boolean) => overlayWindow.setInteractive(Boolean(v)))
  ipcMain.on('overlay:dragStart', () => overlayWindow.dragStart())
  ipcMain.on('overlay:dragEnd', () => overlayWindow.dragEnd())
  ipcMain.on('overlay:editing', (_e, v: boolean) => overlayWindow.setEditing(Boolean(v)))
  ipcMain.handle('overlay:saveNote', (_e, text: string) => {
    const s = overlay.getState()
    if (s?.myChampionKey && s.enemyKey) return store.setNote(`${s.myChampionKey}:${s.enemyKey}`, String(text))
  })

  ipcMain.handle('data:getStatus', () => dataDragon.getStatus())
  ipcMain.handle('data:getChampions', () => dataDragon.getChampions())
  ipcMain.handle('data:getStatic', async () => {
    const sd = await dataDragon.getStatic()
    if (!sd) return null
    // Habilidades do campeão em foco (Draft), do seu campeão na partida e dos inimigos (dicas do radar).
    const enemies = (overlay.getState()?.threats ?? []).map((t) => t.championKey)
    const keys = new Set([builds.getBuilds()?.championKey, overlay.getState()?.myChampionKey, ...enemies].filter(Boolean) as string[])
    const champs = dataDragon.getChampions()
    sd.passives ??= {}
    const passives = sd.passives
    await Promise.all(
      [...keys].map(async (key) => {
        const c = champs.find((x) => x.key === key)
        if (!c) return
        sd.abilities[key] = await dataDragon.abilities(c.id)
        const p = await dataDragon.passive(c.id)
        if (p) passives[key] = p
      }),
    )
    return sd
  })
  ipcMain.handle('data:refresh', async () => {
    matchupStats.clearMemory()
    const s = await dataDragon.sync(true)
    draft?.refresh()
    return s
  })
}

app.whenReady().then(async () => {
  if (!gotLock) return
  const userData = app.getPath('userData')
  app.setAppUserModelId('local.gui.lol-draft-companion')
  win = new WinSystem(userData, process.execPath, app.getAppPath())
  if (win.windows && !isDev) {
    const [elevated, taskInstalled] = await Promise.all([win.isElevated(), win.taskInstalled()])
    systemStatus = { ...systemStatus, elevated, taskInstalled }
    log(`início: administrador=${elevated ? 'sim' : 'não'} tarefas=${taskInstalled ? 'sim' : 'não'} escondido=${startHidden ? 'sim' : 'não'} pela-tarefa=${fromTask ? 'sim' : 'não'}`)
    // Aberto pelo atalho comum, mas o modo administrador já foi ativado: reabre por ele.
    if (!elevated && taskInstalled && !fromTask && (await relaunchElevated())) return
  }
  const version = await runningVersion(import.meta.dirname, app.getVersion())
  updater = new Updater(userData, version, (url) => net.fetch(url, { cache: 'no-store' }), (s) => send('updates:status', s), log)
  store = new LocalStore(userData)
  dataDragon = new DataDragon(
    userData,
    (url) => net.fetch(url),
    () => store.settings.dataCacheTtlHours,
    (s) => {
      send('data:status', s)
      // Os campeões chegaram (ou mudou o patch): o Draft precisa deles para nomes, slugs e Raio-X.
      if (s.championCount !== lastChampionCount) {
        lastChampionCount = s.championCount
        draft?.refresh()
      }
    },
  )
  matchupStats = new MatchupStats(
    join(userData, 'stats'),
    (url) => net.fetch(url),
    () => store.settings.statsTier,
    () => store.settings.dataCacheTtlHours,
  )
  // Aberto ao entrar no Windows, mas a opção está desligada: sai sem aparecer.
  if (startHidden && !store.settings.startWithWindows) {
    quitting = true
    app.quit()
    return
  }
  lcu = new LcuClient(
    () => store.settings,
    (s) => {
      send('lcu:status', s)
      // O LoL acabou de abrir: mostra o app (menos se já estiver em partida).
      if (s.connected && !lcuWasConnected && store.settings.showOnLolOpen && !(s.phase && GAME_PHASES.has(s.phase))) showMain()
      if (!s.connected) importedFor = null
      const me = s.connected ? s.summoner : null
      if (me && importedFor !== (me.puuid ?? me.gameName)) {
        importedFor = me.puuid ?? me.gameName
        void importHistory()
      }
      if (me?.puuid) {
        currentAccount = me.puuid
        store.seeAccount({ id: me.puuid, name: me.gameName, tag: me.tagLine, icon: me.profileIconId })
      }
      lcuWasConnected = s.connected
      onPhase(s.connected ? s.phase : null)
    },
    (session) => draft?.setSession(session),
    log,
  )
  matchDetails = new MatchDetails(join(userData, 'matches'), (id) => lcu.getGameDetail(id), (id) => lcu.getGameTimeline(id), log)
  replay = new ReplayService({
    request: (method, path, body) => lcu.request(method, path, body),
    api: new ReplayApi(),
    installPath: () => store.settings.leagueInstallPath,
    busy: () => inGameNow || (lastPhase !== null && REPLAY_BUSY.has(lastPhase)),
    onStatus: (s) => send('match:replay', s),
    log,
  })
  patchChanges = new PatchChanges(join(userData, 'patch'), (url) => net.fetch(url))
  builds = new BuildService(
    new OtpBuilds(join(userData, 'builds'), (url) => net.fetch(url)),
    lcu,
    () => dataDragon.getChampions(),
    () => store.settings,
    (b) => send('builds:state', b),
    (key) => store.get().favorites[key] ?? null,
    () => dataDragon.getStatic(),
    matchupStats,
    (key) => store.get().styles[key] ?? null,
    new MonoGames(join(userData, 'monos'), (url) => net.fetch(url)),
  )
  draft = new DraftService(
    matchupStats,
    () => dataDragon.getChampions(),
    () => store.get().pool,
    (s) => {
      send('draft:state', s)
      builds.onDraft(s)
      if (s?.active && !s.demo && s.myChampionKey) lastDraft = s
    },
    () => mergeMatches(store.get().history, store.get().imported),
  )
  overlayWindow = new OverlayWindow(
    () => store.settings,
    (key) => store.get().overlayProfiles[key]?.positions ?? null,
    (key, mode, pos) => {
      // Com perfil do campeão, a posição vai para o perfil; senão, para as configurações gerais.
      const profile = key ? store.get().overlayProfiles[key] : undefined
      if (key && profile) store.setProfile(key, { ...profile, positions: { ...profile.positions, [mode]: pos } })
      else store.setSettings({ overlayPositions: { ...store.settings.overlayPositions, [mode]: pos } })
    },
    () => {
      sendOverlay(overlay.getState())
      send('game:status', gameStatus())
    },
    log,
    () => overlay.cyclePlayer(1),
  )
  const liveApi = new LiveClientApi()
  overlay = new OverlayService(
    // Assistindo a um replay ou espectando: não é partida sua, então nada de overlay nem histórico.
    { allGameData: async () => (lastPhase === 'WatchInProgress' ? null : liveApi.allGameData()) },
    matchupStats,
    builds,
    () => dataDragon.getChampions(),
    () => dataDragon.getStatic(),
    () => store.get().matchupNotes,
    (s) => {
      if (s) {
        overlayWindow.setChampion(s.myChampionKey)
        overlayWindow.setDead(s.isDead)
        const g = s.champGuide
        overlayWindow.setGuideExtra(g?.kaisa || g?.stack ? 190 : g?.aphelios?.main ? 140 : 0)
      }
      sendOverlay(s)
    },
    (inGame) => {
      inGameNow = inGame
      overlayWindow.setInGame(inGame)
      send('game:status', gameStatus())
    },
    log,
    {
      itemAlerts: () => store.settings.overlayItemAlerts,
      adaptBuild: () => store.settings.overlayAdaptBuild,
      csTarget: () => store.settings.csTarget,
      hasProfile: (key) => Boolean(store.get().overlayProfiles[key]),
      stackTargets: () => store.settings.stackTargets,
      kaisaReq: async () => {
        // Q: efeito 6, W: efeito 2, E: efeito 6 (rank 1) no arquivo da Kai'Sa.
        const [q, w, e] = await Promise.all([dataDragon.spellEffect('Kaisa', 0, 6), dataDragon.spellEffect('Kaisa', 1, 2), dataDragon.spellEffect('Kaisa', 2, 6)])
        return { Q: q, W: w, E: e }
      },
      onMatchEnd: (rec) => {
        const snap = rankBefore
        rankBefore = null
        const mine = currentAccount ? { ...rec, account: currentAccount } : rec
        const full = snap ? { ...mine, lp: { queue: snap.queue, before: { tier: snap.before.tier, division: snap.before.division, lp: snap.before.lp }, after: null, delta: null } } : mine
        store.addHistory(full)
        send('game:ended', full)
        if (snap) trackLp(full.at, snap)
        importAfterMatch(full.at)
      },
    },
  )
  const shortcutSig = () => [store.settings.overlayShortcut, store.settings.overlayCycleShortcut, store.settings.overlayModeShortcut].join('|')
  lastShortcut = shortcutSig()
  store.onChange((data) => {
    send('store:changed', data)
    draft?.refresh()
    builds.reassemble()
    overlayWindow.refreshSettings()
    void overlay.refresh()
    syncLoginItem()
    if (shortcutSig() !== lastShortcut) {
      lastShortcut = shortcutSig()
      overlayWindow.updateShortcut()
    }
  })

  protocol.handle('dd', async (req) => {
    const url = new URL(req.url)
    if (url.host !== 'cdn') return new Response('not found', { status: 404 })
    const img = await dataDragon.getImage(url.pathname).catch(() => null)
    if (!img) return new Response('not found', { status: 404 })
    return new Response(new Uint8Array(img.body), { headers: { 'content-type': img.type, 'cache-control': 'max-age=31536000' } })
  })

  registerIpc()
  createTray()
  syncLoginItem()
  createMainWindow(!startHidden)
  if (startHidden) log('aberto escondido; esperando o LoL')
  lcu.start()
  overlay.start()
  void dataDragon.sync()
  if (!process.env.ELECTRON_RENDERER_URL) updater.start()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow()
  })
})

app.on('before-quit', () => {
  quitting = true
})

app.on('will-quit', () => {
  tray?.destroy()
  updater?.stop()
  overlay?.stop()
  overlayWindow?.destroy()
})

app.on('window-all-closed', () => {
  lcu?.stop()
  if (process.platform !== 'darwin') app.quit()
})
