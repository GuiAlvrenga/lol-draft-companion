import { BrowserWindow, globalShortcut, screen } from 'electron'
import { join } from 'node:path'

/**
 * Janela do overlay: transparente, sem bordas, sempre por cima do jogo
 * (que precisa estar em "Janela Sem Bordas") e com click-through.
 *
 * Nada é injetado no jogo: é uma janela comum do Windows por cima dele.
 * O clique passa direto para o jogo, exceto quando o mouse está sobre um
 * botão do painel (o renderer avisa por setInteractive).
 *
 * O atalho global só é registrado enquanto uma partida está rolando,
 * para não "roubar" o Ctrl+X do Windows no resto do tempo.
 */

export type OverlayMode = 'hidden' | 'full' | 'compact'

const FULL = { width: 980, height: 620 }
const COMPACT = { width: 560, height: 64 }

export class OverlayWindow {
  private win: BrowserWindow | null = null
  private mode: OverlayMode = 'hidden'
  private shortcut: string | null = null
  private inGame = false
  /** false quando outro programa já usa o atalho (o Windows não deixa registrar). */
  shortcutOk = true

  constructor(
    private readonly getShortcut: () => string,
    private readonly getCompactFixed: () => boolean,
    private readonly onModeChange: (mode: OverlayMode) => void,
    private readonly log: (msg: string) => void = () => {},
  ) {}

  getMode(): OverlayMode {
    return this.mode
  }

  /** Partida começou/terminou (Live Client Data API). */
  setInGame(inGame: boolean): void {
    if (inGame === this.inGame) return
    this.inGame = inGame
    if (inGame) {
      this.registerShortcut()
      // Com "Modo Compacto fixo", a faixa mínima fica sempre visível na partida.
      this.setMode(this.getCompactFixed() ? 'compact' : 'hidden')
    } else {
      this.unregisterShortcut()
      this.setMode('hidden')
    }
  }

  /** Atalho global: mostra o painel completo ou esconde. */
  toggle(): void {
    if (this.mode === 'full') this.setMode(this.getCompactFixed() ? 'compact' : 'hidden')
    else this.setMode('full')
  }

  setMode(mode: OverlayMode): void {
    this.mode = mode
    this.keepOnTop(mode !== 'hidden')
    if (mode === 'hidden') {
      this.win?.hide()
    } else {
      const win = this.ensure()
      const area = screen.getPrimaryDisplay().workArea
      const size = mode === 'full' ? FULL : COMPACT
      win.setBounds({
        x: Math.round(area.x + (area.width - size.width) / 2),
        y: Math.round(area.y + (mode === 'full' ? Math.max(40, (area.height - size.height) / 2 - 40) : 6)),
        width: size.width,
        height: size.height,
      })
      win.setIgnoreMouseEvents(true, { forward: true })
      win.showInactive()
      win.setAlwaysOnTop(true, 'screen-saver')
      win.moveTop()
      this.log(`overlay ${mode} em ${JSON.stringify(win.getBounds())}`)
    }
    this.onModeChange(mode)
  }

  /**
   * O jogo, ao ganhar foco, pode passar na frente de janelas "sempre no topo".
   * Enquanto o overlay está visível, reafirma a posição no topo a cada segundo.
   */
  private topTimer: NodeJS.Timeout | null = null
  private keepOnTop(on: boolean): void {
    if (this.topTimer) clearInterval(this.topTimer)
    this.topTimer = null
    if (!on) return
    this.topTimer = setInterval(() => {
      const w = this.win
      if (!w || w.isDestroyed() || !w.isVisible()) return
      w.setAlwaysOnTop(true, 'screen-saver', 1)
      w.moveTop()
    }, 1000)
  }

  /** O mouse está sobre uma área clicável do painel. */
  setInteractive(interactive: boolean): void {
    if (!this.win) return
    if (interactive) this.win.setIgnoreMouseEvents(false)
    else this.win.setIgnoreMouseEvents(true, { forward: true })
  }

  /** Editar a nota precisa de teclado: ganha foco e devolve depois. */
  setEditing(editing: boolean): void {
    if (!this.win) return
    this.win.setFocusable(editing)
    if (editing) {
      this.win.setIgnoreMouseEvents(false)
      this.win.focus()
    } else {
      this.win.blur()
    }
  }

  /** O atalho mudou nas configurações. */
  updateShortcut(): void {
    if (!this.inGame) return
    this.unregisterShortcut()
    this.registerShortcut()
  }

  destroy(): void {
    this.keepOnTop(false)
    this.unregisterShortcut()
    this.win?.destroy()
    this.win = null
  }

  private registerShortcut(): void {
    const accel = this.getShortcut()
    try {
      this.shortcutOk =
        !!accel &&
        globalShortcut.register(accel, () => {
          this.log(`atalho ${accel} pressionado`)
          this.toggle()
        })
      if (this.shortcutOk) this.shortcut = accel
    } catch (e) {
      this.shortcutOk = false
      this.log(`atalho inválido "${accel}": ${(e as Error).message}`)
    }
    this.log(this.shortcutOk ? `atalho ${accel} registrado` : `não consegui registrar o atalho ${accel} (outro programa usa?)`)
  }

  private unregisterShortcut(): void {
    if (this.shortcut) globalShortcut.unregister(this.shortcut)
    this.shortcut = null
  }

  private ensure(): BrowserWindow {
    if (this.win && !this.win.isDestroyed()) return this.win
    const win = new BrowserWindow({
      ...FULL,
      show: false,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      focusable: false,
      hasShadow: false,
      alwaysOnTop: true,
      title: 'LoL Draft Companion • Overlay',
      webPreferences: {
        preload: join(import.meta.dirname, '../preload/preload.cjs'),
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
      },
    })
    win.setAlwaysOnTop(true, 'screen-saver')
    win.setVisibleOnAllWorkspaces(true)
    win.webContents.on('will-navigate', (e) => e.preventDefault())
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    if (process.env.ELECTRON_RENDERER_URL) void win.loadURL(`${process.env.ELECTRON_RENDERER_URL}#overlay`)
    else void win.loadFile(join(import.meta.dirname, '../renderer/index.html'), { hash: 'overlay' })
    win.on('closed', () => (this.win = null))
    this.win = win
    return win
  }
}
