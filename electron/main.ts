import { app, BrowserWindow, ipcMain, net, protocol, shell } from 'electron'
import { appendFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Lane, OverlayState, PoolEntry, Settings } from '../shared/types'
import { OverlayWindow } from './overlayWindow'
import { BuildService } from './services/buildService'
import { DataDragon } from './services/dataDragon'
import { DraftService } from './services/draftService'
import { LcuClient } from './services/lcuClient'
import { LiveClientApi } from './services/liveClientApi'
import { LocalStore } from './services/localStore'
import { OverlayService } from './services/overlayService'
import { MatchupStats } from './services/providers/matchupStats'
import { OtpBuilds } from './services/providers/otpBuilds'
import { runningVersion, Updater } from './services/updater'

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

// Só uma instância (o atalho global e a conexão com o cliente não podem duplicar).
if (!app.requestSingleInstanceLock()) app.quit()
app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.show()
    mainWindow.focus()
  }
})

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

function createMainWindow(): void {
  mainWindow = new BrowserWindow({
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
  mainWindow.once('ready-to-show', () => mainWindow?.show())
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
  ipcMain.handle('lcu:getPersonalStats', () => lcu.getPersonalStats())

  ipcMain.handle('draft:getState', () => draft!.getState())
  ipcMain.handle('draft:setEnemyLane', (_e, cellId: number, lane: Lane | null) => draft!.setEnemyLane(Number(cellId), lane))
  ipcMain.handle('draft:startDemo', () => draft!.startDemo())
  ipcMain.handle('draft:stopDemo', () => draft!.stopDemo())
  ipcMain.handle('stats:getPoolReference', () => draft!.poolReference())

  ipcMain.handle('builds:get', () => builds.getBuilds())
  ipcMain.handle('builds:getSelected', () => builds.getSelected())
  ipcMain.handle('builds:select', (_e, index: number) => builds.selectPlayer(Number(index)))
  ipcMain.handle('builds:import', () => builds.importSelected({ itemSet: true }))
  ipcMain.handle('builds:toggleFavorite', (_e, index: number) => {
    const p = builds.favoritePayload(Number(index))
    if (p) store.setFavorite(p.championKey, p.fav)
  })
  ipcMain.handle('store:clearHistory', () => store.clearHistory())
  ipcMain.handle('updates:getStatus', () => updater.getStatus())
  ipcMain.handle('updates:check', () => updater.check())
  ipcMain.handle('updates:restart', () => {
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
    // Habilidades do campeão em foco (Draft) e do seu campeão na partida.
    const keys = new Set([builds.getBuilds()?.championKey, overlay.getState()?.myChampionKey].filter(Boolean) as string[])
    const champs = dataDragon.getChampions()
    for (const key of keys) {
      const c = champs.find((x) => x.key === key)
      if (c) sd.abilities[key] = await dataDragon.abilities(c.id)
    }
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
  const userData = app.getPath('userData')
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
  lcu = new LcuClient(
    () => store.settings,
    (s) => send('lcu:status', s),
    (session) => draft?.setSession(session),
  )
  builds = new BuildService(
    new OtpBuilds(join(userData, 'builds'), (url) => net.fetch(url)),
    lcu,
    () => dataDragon.getChampions(),
    () => store.settings,
    (b) => send('builds:state', b),
    (key) => store.get().favorites[key] ?? null,
    () => dataDragon.getStatic(),
  )
  draft = new DraftService(
    matchupStats,
    () => dataDragon.getChampions(),
    () => store.get().pool,
    (s) => {
      send('draft:state', s)
      builds.onDraft(s)
    },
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
  )
  overlay = new OverlayService(
    new LiveClientApi(),
    matchupStats,
    builds,
    () => dataDragon.getChampions(),
    () => dataDragon.getStatic(),
    () => store.get().matchupNotes,
    (s) => {
      if (s) {
        overlayWindow.setChampion(s.myChampionKey)
        overlayWindow.setDead(s.isDead)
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
      csTarget: () => store.settings.csTarget,
      hasProfile: (key) => Boolean(store.get().overlayProfiles[key]),
      onMatchEnd: (rec) => {
        store.addHistory(rec)
        send('game:ended', rec)
      },
    },
  )
  lastShortcut = store.settings.overlayShortcut
  store.onChange((data) => {
    send('store:changed', data)
    draft?.refresh()
    builds.reassemble()
    overlayWindow.refreshSettings()
    void overlay.refresh()
    if (store.settings.overlayShortcut !== lastShortcut) {
      lastShortcut = store.settings.overlayShortcut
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
  createMainWindow()
  lcu.start()
  overlay.start()
  void dataDragon.sync()
  if (!process.env.ELECTRON_RENDERER_URL) updater.start()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow()
  })
})

app.on('will-quit', () => {
  updater?.stop()
  overlay?.stop()
  overlayWindow?.destroy()
})

app.on('window-all-closed', () => {
  lcu?.stop()
  if (process.platform !== 'darwin') app.quit()
})
