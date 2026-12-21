import { app, BrowserWindow, ipcMain, net, protocol, shell } from 'electron'
import { join } from 'node:path'
import type { Lane, PoolEntry, Settings } from '../shared/types'
import { DataDragon } from './services/dataDragon'
import { DraftService } from './services/draftService'
import { LcuClient } from './services/lcuClient'
import { LocalStore } from './services/localStore'
import { MatchupStats } from './services/providers/matchupStats'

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
let lastChampionCount = 0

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
  mainWindow.on('closed', () => (mainWindow = null))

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

  ipcMain.handle('data:getStatus', () => dataDragon.getStatus())
  ipcMain.handle('data:getChampions', () => dataDragon.getChampions())
  ipcMain.handle('data:refresh', async () => {
    matchupStats.clearMemory()
    const s = await dataDragon.sync(true)
    draft?.refresh()
    return s
  })
}

app.whenReady().then(() => {
  const userData = app.getPath('userData')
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
  draft = new DraftService(
    matchupStats,
    () => dataDragon.getChampions(),
    () => store.get().pool,
    (s) => send('draft:state', s),
  )
  store.onChange(() => draft?.refresh())
  lcu = new LcuClient(
    () => store.settings,
    (s) => send('lcu:status', s),
    (session) => draft?.setSession(session),
  )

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
  void dataDragon.sync()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow()
  })
})

app.on('window-all-closed', () => {
  lcu?.stop()
  if (process.platform !== 'darwin') app.quit()
})
