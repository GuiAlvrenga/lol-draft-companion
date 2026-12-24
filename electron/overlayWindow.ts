import { BrowserWindow, globalShortcut, screen } from 'electron'
import { KeyWatcher } from './services/keyWatcher'
import { join } from 'node:path'
import type { Settings } from '../shared/types'

/**
 * Janela do overlay: transparente, sem bordas, sempre por cima do jogo
 * (que precisa estar em "Janela Sem Bordas") e com click-through.
 *
 * Nada é injetado no jogo: é uma janela comum do Windows por cima dele.
 * O clique passa direto para o jogo, exceto quando o mouse está sobre um
 * botão do painel (o renderer avisa por setInteractive). No modo fantasma,
 * nem os botões pegam o clique.
 *
 * Posição: por padrão no canto superior esquerdo; arrastando pela alça do
 * painel, a posição fica salva (por modo, e por campeão se houver perfil).
 */

export type OverlayMode = 'hidden' | 'full' | 'compact'
type ShortcutId = 'toggle' | 'cycle' | 'mode'

const FULL = { width: 980, height: 640 }
const COMPACT = { width: 600, height: 64 }

type Pos = { x: number; y: number }

export class OverlayWindow {
  private win: BrowserWindow | null = null
  private mode: OverlayMode = 'hidden'
  private shortcuts: string[] = []
  private inGame = false
  private dead = false
  private champion: string | null = null
  private moveTimer: NodeJS.Timeout | null = null
  private dragging = false
  private dragTimer: NodeJS.Timeout | null = null
  private applying = false
  private topTimer: NodeJS.Timeout | null = null
  private cursorTimer: NodeJS.Timeout | null = null
  /** A janela está pegando o mouse agora (senão, ele passa para o jogo). */
  private catching = false
  private cursorInside = false
  /** false quando outro programa já usa o atalho (o Windows não deixa registrar). */
  shortcutOk = true
  /** Lê as teclas direto (o LoL bloqueia o atalho global com o jogo em foco). */
  private readonly keys = new KeyWatcher((id) => this.onShortcut(id as ShortcutId, 'teclado'), (m) => this.log(m))
  private lastShortcutAt: Record<string, number> = {}

  constructor(
    private readonly getSettings: () => Settings,
    private readonly getProfilePositions: (championKey: string) => Settings['overlayPositions'] | null,
    private readonly savePosition: (championKey: string | null, mode: 'full' | 'compact', pos: Pos) => void,
    private readonly onModeChange: (mode: OverlayMode) => void,
    private readonly log: (msg: string) => void = () => {},
    /** Atalho "trocar build" (o overlay escolhe a próxima build da lista). */
    private readonly onCycleBuild: () => void = () => {},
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
      // O Ctrl+X pode não chegar com o jogo em foco: por padrão o overlay já abre sozinho.
      const s = this.getSettings()
      const auto = s.overlayAutoOpen !== 'off' ? s.overlayAutoOpen : s.overlayCompactFixed ? 'compact' : 'hidden'
      this.setMode(auto)
    } else {
      this.unregisterShortcut()
      this.dead = false
      this.setMode('hidden')
    }
  }

  /** Campeão atual (para usar a posição do perfil dele). */
  setChampion(key: string | null): void {
    if (key === this.champion) return
    this.champion = key
    if (this.mode !== 'hidden') this.apply()
  }

  /** Você morreu/reviveu: aplica "esconder quando morto" / "só quando morto". */
  setDead(dead: boolean): void {
    if (dead === this.dead) return
    this.dead = dead
    this.apply()
  }

  /** Atalho global: mostra o painel completo ou volta para o modo de partida. */
  toggle(): void {
    if (this.mode === 'full') {
      const s = this.getSettings()
      this.setMode(s.overlayAutoOpen === 'compact' || s.overlayCompactFixed ? 'compact' : 'hidden')
    } else this.setMode('full')
  }

  /** Atalho "faixa/painel": alterna entre a faixa fina e o painel completo. */
  toggleCompact(): void {
    this.setMode(this.mode === 'compact' ? 'full' : 'compact')
  }

  setMode(mode: OverlayMode): void {
    this.mode = mode
    this.apply()
    this.onModeChange(mode)
  }

  /** Configurações mudaram (tamanho, fantasma, modo morto). */
  refreshSettings(): void {
    // Salvar a posição no fim do arrasto mexe nas configurações: não reposiciona no meio dele.
    if (this.mode !== 'hidden' && !this.dragging) this.apply()
  }

  private visible(): boolean {
    if (this.mode === 'hidden') return false
    const dm = this.getSettings().overlayDeadMode
    if (dm === 'hideWhenDead' && this.dead) return false
    if (dm === 'onlyWhenDead' && !this.dead) return false
    return true
  }

  private positionFor(mode: 'full' | 'compact'): Pos {
    const saved = (this.champion ? this.getProfilePositions(this.champion)?.[mode] : null) ?? this.getSettings().overlayPositions[mode]
    const onScreen = (p: Pos) =>
      screen.getAllDisplays().some((d) => p.x >= d.bounds.x - 50 && p.x < d.bounds.x + d.bounds.width - 50 && p.y >= d.bounds.y - 20 && p.y < d.bounds.y + d.bounds.height - 40)
    if (saved && onScreen(saved)) return saved
    // Padrão: em cima, à esquerda (longe do placar e do minimapa).
    const area = screen.getPrimaryDisplay().bounds
    return { x: area.x + 12, y: area.y + 12 }
  }

  private guideExtra = 0

  /** Espaço extra na faixa para a evolução da Kai'Sa / meta de acúmulos (só nesses campeões). */
  setGuideExtra(px: number): void {
    if (px === this.guideExtra) return
    this.guideExtra = px
    if (this.win && this.visible() && !this.dragging) this.apply()
  }

  private apply(): void {
    this.keepOnTop(false)
    this.watchCursor(false)
    if (!this.visible()) {
      this.win?.hide()
      return
    }
    const mode = this.mode as 'full' | 'compact'
    const win = this.ensure()
    const scale = this.getSettings().overlayScale
    // A faixa ganha espaço para o cantinho do ADC inimigo e para o saldo da dupla de bot.
    const blocks = this.getSettings().overlayBlocks
    const extra = (blocks?.enemyAdc === false ? 0 : 170) + (blocks?.botDuo === false ? 0 : 64) + (blocks?.champGuide === false ? 0 : this.guideExtra)
    const base = mode === 'full' ? FULL : { ...COMPACT, width: COMPACT.width + extra }
    const size = { width: Math.round(base.width * scale), height: Math.round(base.height * scale) }
    const pos = this.positionFor(mode)
    this.applying = true
    win.setBounds({ ...pos, ...size })
    win.webContents.setZoomFactor(scale)
    setTimeout(() => (this.applying = false), 300)
    this.setCatching(false)
    win.showInactive()
    win.setAlwaysOnTop(true, 'screen-saver')
    win.moveTop()
    this.keepOnTop(true)
    this.watchCursor(true)
    this.log(`overlay ${mode} em ${JSON.stringify(win.getBounds())}`)
  }

  /**
   * O jogo, ao ganhar foco, pode passar na frente de janelas "sempre no topo".
   * Enquanto o overlay está visível, reafirma a posição no topo a cada segundo.
   */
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

  /**
   * Diz ao painel onde está o cursor. Sem isso ele dependia só dos movimentos
   * que o Windows repassa: depois de abrir ou redimensionar o painel com o mouse
   * parado em cima, a janela seguia deixando a rodinha passar para o jogo.
   */
  private watchCursor(on: boolean): void {
    if (this.cursorTimer) clearInterval(this.cursorTimer)
    this.cursorTimer = null
    this.cursorInside = false
    if (!on) return
    this.cursorTimer = setInterval(() => {
      const w = this.win
      if (!w || w.isDestroyed() || !w.isVisible() || this.dragging) return
      const c = screen.getCursorScreenPoint()
      const b = w.getBounds()
      const inside = c.x >= b.x && c.x < b.x + b.width && c.y >= b.y && c.y < b.y + b.height
      if (!inside && !this.cursorInside && !this.catching) return
      this.cursorInside = inside
      const zoom = w.webContents.getZoomFactor()
      w.webContents.send('overlay:cursor', { inside, x: (c.x - b.x) / zoom, y: (c.y - b.y) / zoom, catching: this.catching })
    }, 80)
  }

  private setCatching(on: boolean): void {
    this.catching = on
    if (on) this.win?.setIgnoreMouseEvents(false)
    else this.win?.setIgnoreMouseEvents(true, { forward: true })
  }

  /**
   * Arrastar pela alça. A janela é transparente e deixa o clique passar para o
   * jogo; a região de arrasto do Windows ("app-region: drag") não funciona
   * direito assim. Então o main segue o cursor enquanto o botão está apertado.
   */
  dragStart(): void {
    const win = this.win
    if (!win || win.isDestroyed() || this.mode === 'hidden') return
    this.dragEnd(false)
    const start = screen.getCursorScreenPoint()
    const [wx, wy] = win.getPosition()
    this.dragging = true
    this.setCatching(true)
    const began = Date.now()
    this.dragTimer = setInterval(() => {
      if (!this.win || this.win.isDestroyed()) return this.dragEnd(false)
      // Segurança: se o "soltou" se perder, para sozinho.
      if (Date.now() - began > 20_000) return this.dragEnd()
      const c = screen.getCursorScreenPoint()
      const x = wx + c.x - start.x
      const y = wy + c.y - start.y
      const [cx, cy] = this.win.getPosition()
      if (cx !== x || cy !== y) this.win.setPosition(x, y)
    }, 12)
  }

  dragEnd(save = true): void {
    if (this.dragTimer) clearInterval(this.dragTimer)
    this.dragTimer = null
    if (!this.dragging) return
    this.dragging = false
    const win = this.win
    if (!win || win.isDestroyed() || this.mode === 'hidden' || !save) return
    const [x, y] = win.getPosition()
    this.savePosition(this.champion, this.mode as 'full' | 'compact', { x, y })
    this.log(`overlay ${this.mode} arrastado para ${JSON.stringify({ x, y })}`)
  }

  /** O mouse está sobre uma área clicável do painel (no modo fantasma, nada pega o clique). */
  setInteractive(interactive: boolean): void {
    if (!this.win || this.dragging) return
    const on = interactive && !this.getSettings().overlayGhost
    if (on !== this.catching) this.setCatching(on)
  }

  /** Editar a nota precisa de teclado: ganha foco e devolve depois. */
  setEditing(editing: boolean): void {
    if (!this.win) return
    this.win.setFocusable(editing)
    if (editing) {
      this.setCatching(true)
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
    this.dragEnd(false)
    this.keepOnTop(false)
    this.watchCursor(false)
    this.unregisterShortcut()
    this.win?.destroy()
    this.win = null
  }

  private bindings(): { id: ShortcutId; accel: string }[] {
    const s = this.getSettings()
    const list: { id: ShortcutId; accel: string }[] = [
      { id: 'toggle', accel: s.overlayShortcut },
      { id: 'cycle', accel: s.overlayCycleShortcut },
      { id: 'mode', accel: s.overlayModeShortcut },
    ]
    // Atalho vazio fica desligado; atalho repetido vale só para o primeiro.
    const seen = new Set<string>()
    return list.filter((b) => {
      const k = b.accel?.trim().toLowerCase()
      if (!k || seen.has(k)) return false
      seen.add(k)
      return true
    })
  }

  private registerShortcut(): void {
    const list = this.bindings()
    let mainOk = false
    for (const b of list) {
      let ok = false
      try {
        ok = globalShortcut.register(b.accel, () => this.onShortcut(b.id, 'atalho do Windows'))
      } catch (e) {
        this.log(`atalho inválido "${b.accel}": ${(e as Error).message}`)
      }
      if (ok) this.shortcuts.push(b.accel)
      if (b.id === 'toggle') mainOk = ok
      this.log(ok ? `atalho ${b.accel} registrado (${b.id})` : `não consegui registrar o atalho ${b.accel} (outro programa usa?)`)
    }
    this.shortcutOk = mainOk
    this.keys.start(list)
    // Mesmo se o Windows recusar o atalho, o leitor de teclas cobre.
    if (!this.shortcutOk && this.keys.running) this.shortcutOk = true
  }

  /** Os dois caminhos podem pegar o mesmo aperto: só vale um a cada 350 ms por atalho. */
  private onShortcut(id: ShortcutId, via: string): void {
    const now = Date.now()
    if (now - (this.lastShortcutAt[id] ?? 0) < 350) return
    this.lastShortcutAt[id] = now
    this.log(`atalho pressionado (${id}, ${via})`)
    if (id === 'cycle') {
      this.onCycleBuild()
      // Trocar a build com o overlay escondido não adianta nada: mostra a faixa.
      if (this.mode === 'hidden') this.setMode('compact')
    } else if (id === 'mode') this.toggleCompact()
    else this.toggle()
  }

  private unregisterShortcut(): void {
    for (const a of this.shortcuts) globalShortcut.unregister(a)
    this.shortcuts = []
    this.keys.stop()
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
      movable: true,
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
    // Moveu a janela por outro caminho (ex.: Windows+setas): salva a nova posição do modo atual.
    win.on('moved', () => {
      if (this.applying || this.dragging || this.mode === 'hidden') return
      if (this.moveTimer) clearTimeout(this.moveTimer)
      this.moveTimer = setTimeout(() => {
        const b = win.getBounds()
        this.savePosition(this.champion, this.mode as 'full' | 'compact', { x: b.x, y: b.y })
      }, 400)
    })
    if (process.env.ELECTRON_RENDERER_URL) void win.loadURL(`${process.env.ELECTRON_RENDERER_URL}#overlay`)
    else void win.loadFile(join(import.meta.dirname, '../renderer/index.html'), { hash: 'overlay' })
    win.on('closed', () => (this.win = null))
    this.win = win
    return win
  }
}
