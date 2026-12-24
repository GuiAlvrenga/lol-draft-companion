import { spawn, type ChildProcess } from 'node:child_process'
import { createInterface } from 'node:readline'

/**
 * Segundo caminho para o atalho do overlay no Windows.
 *
 * Com o jogo em foco, o LoL bloqueia os atalhos globais do Windows
 * (RegisterHotKey, que é o que o Electron usa), mesmo com o app como
 * administrador. Aqui o estado das teclas é lido direto (GetAsyncKeyState),
 * que o jogo não bloqueia.
 *
 * Sem DLL nem .exe novo (o Controle Inteligente de Aplicativos bloquearia):
 * quem lê as teclas é o PowerShell do próprio Windows, assinado pela
 * Microsoft, com a função do Windows declarada em memória (Reflection.Emit,
 * sem compilar arquivo no disco). Ele só fica rodando durante a partida.
 */

const VK: Record<string, number> = {
  SPACE: 0x20, TAB: 0x09, ENTER: 0x0d, RETURN: 0x0d, ESC: 0x1b, ESCAPE: 0x1b, BACKSPACE: 0x08,
  INSERT: 0x2d, DELETE: 0x2e, HOME: 0x24, END: 0x23, PAGEUP: 0x21, PAGEDOWN: 0x22,
  UP: 0x26, DOWN: 0x28, LEFT: 0x25, RIGHT: 0x27,
  PLUS: 0xbb, '=': 0xbb, MINUS: 0xbd, '-': 0xbd, ',': 0xbc, '.': 0xbe, '/': 0xbf, ';': 0xba, "'": 0xde, '[': 0xdb, ']': 0xdd, '\\': 0xdc, '`': 0xc0,
}

const MOD: Record<string, number> = {
  CTRL: 0x11, CONTROL: 0x11, COMMANDORCONTROL: 0x11, CMDORCTRL: 0x11,
  SHIFT: 0x10,
  ALT: 0x12, OPTION: 0x12, ALTGR: 0x12,
  SUPER: 0x5b, META: 0x5b, CMD: 0x5b, COMMAND: 0x5b,
}

/** "Ctrl+Shift+X" -> teclas virtuais do Windows. null se não der para ler. */
export function parseAccelerator(accel: string): { mods: number[]; key: number } | null {
  const parts = accel.split('+').map((p) => p.trim()).filter(Boolean)
  if (!parts.length) return null
  const mods: number[] = []
  let key: number | null = null
  for (const raw of parts) {
    const p = raw.toUpperCase()
    if (MOD[p] !== undefined) {
      if (!mods.includes(MOD[p])) mods.push(MOD[p])
      continue
    }
    if (key !== null) return null
    if (/^[A-Z0-9]$/.test(p)) key = p.charCodeAt(0)
    else if (/^F([1-9]|1[0-9]|2[0-4])$/.test(p)) key = 0x6f + Number(p.slice(1))
    else if (/^NUM([0-9])$/.test(p)) key = 0x60 + Number(p.slice(3))
    else if (VK[p] !== undefined) key = VK[p]
    else return null
  }
  return key === null ? null : { mods, key }
}

export interface KeyBinding {
  id: string
  mods: number[]
  key: number
}

/** Script do PowerShell que avisa "hit <id>" a cada aperto de um dos atalhos. */
export function watcherScript(bindings: KeyBinding[], parentPid: number): string {
  const list = bindings
    .filter((b) => /^[a-z0-9]+$/i.test(b.id))
    .map((b) => `@{ id = '${b.id}'; key = ${Math.trunc(b.key)}; mods = @(${b.mods.map((m) => Math.trunc(m)).join(',')}); was = $false }`)
  return [
    "$ErrorActionPreference = 'Stop'",
    "[Console]::Out.WriteLine('mode ' + $ExecutionContext.SessionState.LanguageMode)",
    '$name = New-Object System.Reflection.AssemblyName("DcKeys")',
    '$asm = [System.Reflection.Emit.AssemblyBuilder]::DefineDynamicAssembly($name, [System.Reflection.Emit.AssemblyBuilderAccess]::Run)',
    '$mod = $asm.DefineDynamicModule("DcKeys")',
    '$tb = $mod.DefineType("DcKeys.U", [System.Reflection.TypeAttributes]"Public, Class")',
    '$m = $tb.DefinePInvokeMethod("GetAsyncKeyState", "user32.dll", [System.Reflection.MethodAttributes]"Public, Static, PinvokeImpl", [System.Reflection.CallingConventions]::Standard, [Int16], [Type[]]@([Int32]), [System.Runtime.InteropServices.CallingConvention]::Winapi, [System.Runtime.InteropServices.CharSet]::Auto)',
    '$m.SetImplementationFlags([System.Reflection.MethodImplAttributes]::PreserveSig)',
    '$u = $tb.CreateType()',
    `$binds = @(${list.join(', ')})`,
    `$parent = ${parentPid}`,
    "[Console]::Out.WriteLine('ready'); [Console]::Out.Flush()",
    '$n = 0',
    'while ($true) {',
    '  foreach ($b in $binds) {',
    '    $down = ($u::GetAsyncKeyState($b.key) -band 0x8000) -ne 0',
    '    if ($down -and -not $b.was) {',
    '      $ok = $true',
    '      foreach ($v in $b.mods) { if (($u::GetAsyncKeyState($v) -band 0x8000) -eq 0) { $ok = $false } }',
    "      if ($ok) { [Console]::Out.WriteLine('hit ' + $b.id); [Console]::Out.Flush() }",
    '    }',
    '    $b.was = $down',
    '  }',
    '  Start-Sleep -Milliseconds 25',
    '  $n++',
    // A cada ~2 s confere se o app ainda está aberto; se não, sai.
    '  if ($n -ge 80) { $n = 0; if (-not (Get-Process -Id $parent -ErrorAction SilentlyContinue)) { exit 0 } }',
    '}',
  ].join('\n')
}

export function encodePowerShell(script: string): string {
  return Buffer.from(script, 'utf16le').toString('base64')
}

export type Spawner = (file: string, args: string[]) => ChildProcess

export class KeyWatcher {
  private child: ChildProcess | null = null
  /** Atalhos do processo atual (chave estável para não reabrir à toa). */
  private sig: string | null = null
  private restarts = 0
  /** Atalhos que devem estar ativos (null = parado de propósito). */
  private wanted: { id: string; accel: string }[] | null = null

  constructor(
    private readonly onHit: (id: string) => void,
    private readonly log: (msg: string) => void = () => {},
    private readonly spawner: Spawner = (file, args) => spawn(file, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }),
    private readonly platform: string = process.platform,
  ) {}

  get running(): boolean {
    return this.child !== null
  }

  /** Começa a ler as teclas dos atalhos dados (id -> atalho no formato do Electron). */
  start(bindings: { id: string; accel: string }[]): void {
    if (this.platform !== 'win32') return
    const list = bindings.filter((b) => b.accel)
    const sig = JSON.stringify(list)
    if (this.child && this.sig === sig) return
    this.stop()
    if (!list.length) return
    this.wanted = list
    this.spawnWatcher(list)
  }

  private spawnWatcher(list: { id: string; accel: string }[]): void {
    const parsed: KeyBinding[] = []
    for (const b of list) {
      const p = parseAccelerator(b.accel)
      if (p) parsed.push({ id: b.id, ...p })
      else this.log(`leitor de teclas: não entendi o atalho "${b.accel}"`)
    }
    if (!parsed.length) return
    const sig = JSON.stringify(list)
    this.sig = sig
    const label = list.map((b) => b.accel).join(', ')
    const script = watcherScript(parsed, process.pid)
    let child: ChildProcess
    try {
      child = this.spawner('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-EncodedCommand', encodePowerShell(script)])
    } catch (e) {
      this.log(`leitor de teclas não abriu: ${(e as Error).message}`)
      return
    }
    this.child = child
    if (child.stdout) {
      createInterface({ input: child.stdout }).on('line', (line) => {
        const l = line.trim()
        if (l === 'hit') this.onHit(list[0].id)
        else if (l.startsWith('hit ')) this.onHit(l.slice(4))
        else if (l === 'ready') {
          this.restarts = 0
          this.log(`leitor de teclas pronto (${label})`)
        } else if (l.startsWith('mode ')) this.log(`leitor de teclas: PowerShell em ${l.slice(5)}`)
      })
    }
    if (child.stderr) {
      createInterface({ input: child.stderr }).on('line', (line) => {
        if (line.trim()) this.log(`leitor de teclas (erro): ${line.trim().slice(0, 300)}`)
      })
    }
    child.on('error', (e) => this.log(`leitor de teclas: ${e.message}`))
    child.on('exit', (code) => {
      if (this.child !== child) return
      this.child = null
      this.log(`leitor de teclas saiu (código ${code})`)
      this.sig = null
      // Caiu sozinho: tenta de novo algumas vezes, sem ficar em laço.
      if (this.wanted && JSON.stringify(this.wanted) === sig && this.restarts < 3) {
        this.restarts++
        setTimeout(() => {
          if (this.wanted && JSON.stringify(this.wanted) === sig && !this.child) this.spawnWatcher(this.wanted)
        }, 2000)
      }
    })
  }

  stop(): void {
    const c = this.child
    this.child = null
    this.sig = null
    this.wanted = null
    this.restarts = 0
    if (c && !c.killed) {
      try {
        c.kill()
      } catch {
        // já saiu
      }
    }
  }
}
