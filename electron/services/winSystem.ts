import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

/**
 * Modo administrador no Windows, sem instalador e sem .exe novo.
 *
 * Por que: com o jogo em foco, o LoL não deixa chegar o atalho global (Ctrl+X)
 * de um app comum. Rodando como administrador, o atalho volta a funcionar.
 *
 * Como: duas tarefas do Agendador de Tarefas do Windows, criadas uma vez (o
 * Windows pede permissão nessa hora). Elas abrem o mesmo Electron de sempre,
 * já como administrador e sem pedir permissão de novo:
 *  - "LoL Draft Companion": aberta pelo próprio app quando você usa o atalho
 *    normal (o app percebe que não está como administrador e se reabre por ela);
 *  - "LoL Draft Companion (Windows)": abre escondido quando você entra no
 *    Windows, e o app aparece quando o LoL abrir.
 */

export const TASK_APP = 'LoL Draft Companion'
export const TASK_LOGIN = 'LoL Draft Companion (Windows)'
/** Argumento que marca "aberto pela tarefa": nunca se reabre de novo (evita laço). */
export const FROM_TASK_ARG = '--from-task'
export const HIDDEN_ARG = '--hidden'

export type Exec = (file: string, args: string[], env?: Record<string, string>) => Promise<{ code: number; stdout: string }>

export const defaultExec: Exec = (file, args, env) =>
  new Promise((resolve) => {
    execFile(file, args, { windowsHide: true, timeout: 120_000, env: env ? { ...process.env, ...env } : process.env }, (err, stdout) => {
      const code = err ? (typeof (err as NodeJS.ErrnoException & { code?: unknown }).code === 'number' ? Number((err as { code: number }).code) : 1) : 0
      resolve({ code, stdout: String(stdout ?? '') })
    })
  })

function xmlEscape(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** Argumento de linha de comando do Windows com aspas quando precisa. */
function quoteArg(s: string): string {
  return /[\s"]/.test(s) ? `"${s.replace(/"/g, '\\"')}"` : s
}

export interface TaskSpec {
  user: string
  execPath: string
  appPath: string
  /** true: dispara ao entrar no Windows (com atraso), abrindo escondido. */
  atLogon: boolean
}

/** XML da tarefa (formato do Agendador de Tarefas, versão 1.2). */
export function taskXml(t: TaskSpec): string {
  const args = [quoteArg(t.appPath), FROM_TASK_ARG, ...(t.atLogon ? [HIDDEN_ARG] : [])].join(' ')
  const triggers = t.atLogon
    ? `<Triggers><LogonTrigger><Enabled>true</Enabled><UserId>${xmlEscape(t.user)}</UserId><Delay>PT15S</Delay></LogonTrigger></Triggers>`
    : '<Triggers />'
  return `<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo>
    <Description>${t.atLogon ? 'Abre o LoL Draft Companion escondido ao entrar no Windows; ele aparece quando o LoL abrir.' : 'Abre o LoL Draft Companion como administrador (necessário para o atalho do overlay funcionar dentro do jogo).'}</Description>
  </RegistrationInfo>
  ${triggers}
  <Principals>
    <Principal id="Author">
      <UserId>${xmlEscape(t.user)}</UserId>
      <LogonType>InteractiveToken</LogonType>
      <RunLevel>HighestAvailable</RunLevel>
    </Principal>
  </Principals>
  <Settings>
    <MultipleInstancesPolicy>Parallel</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <AllowHardTerminate>true</AllowHardTerminate>
    <StartWhenAvailable>false</StartWhenAvailable>
    <RunOnlyIfNetworkAvailable>false</RunOnlyIfNetworkAvailable>
    <IdleSettings>
      <StopOnIdleEnd>false</StopOnIdleEnd>
      <RestartOnIdle>false</RestartOnIdle>
    </IdleSettings>
    <AllowStartOnDemand>true</AllowStartOnDemand>
    <Enabled>true</Enabled>
    <Hidden>false</Hidden>
    <RunOnlyIfIdle>false</RunOnlyIfIdle>
    <WakeToRun>false</WakeToRun>
    <ExecutionTimeLimit>PT0S</ExecutionTimeLimit>
    <Priority>4</Priority>
  </Settings>
  <Actions Context="Author">
    <Exec>
      <Command>${xmlEscape(t.execPath)}</Command>
      <Arguments>${xmlEscape(args)}</Arguments>
      <WorkingDirectory>${xmlEscape(t.appPath)}</WorkingDirectory>
    </Exec>
  </Actions>
</Task>
`
}

/** O schtasks lê o XML em UTF-16 (com BOM); assim acentos no caminho não quebram. */
export function utf16(s: string): Buffer {
  return Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(s, 'utf16le')])
}

/** Script que cria as duas tarefas. Só ASCII: o caminho vem de %~dp0. */
export const INSTALL_CMD = [
  '@echo off',
  `schtasks /Create /TN "${TASK_APP}" /XML "%~dp0app.xml" /F > "%~dp0install.log" 2>&1 || exit /b 11`,
  `schtasks /Create /TN "${TASK_LOGIN}" /XML "%~dp0login.xml" /F >> "%~dp0install.log" 2>&1 || exit /b 12`,
  'exit /b 0',
  '',
].join('\r\n')

/**
 * Abre o script como administrador. O caminho vai por variável de ambiente
 * para não ter problema de aspas. Recusar a permissão faz o Start-Process falhar.
 */
export const ELEVATE_PS =
  "$ErrorActionPreference = 'Stop'; " +
  "try { $p = Start-Process -FilePath $env:ComSpec -ArgumentList '/c', ('\"' + $env:DC_INSTALL_CMD + '\"') -Verb RunAs -WindowStyle Hidden -Wait -PassThru } catch { exit 1 }; " +
  'if ($null -eq $p) { exit 1 }; exit $p.ExitCode'

interface Installed {
  execPath: string
  appPath: string
  at: number
}

export class WinSystem {
  private readonly dir: string
  private elevatedCache: boolean | null = null

  constructor(
    userData: string,
    private readonly execPath: string,
    private readonly appPath: string,
    private readonly exec: Exec = defaultExec,
    private readonly platform: string = process.platform,
  ) {
    this.dir = join(userData, 'tasks')
  }

  get windows(): boolean {
    return this.platform === 'win32'
  }

  /** Processo com integridade Alta (administrador) ou de Sistema. */
  async isElevated(): Promise<boolean> {
    if (!this.windows) return false
    if (this.elevatedCache !== null) return this.elevatedCache
    const r = await this.exec('whoami', ['/groups'])
    this.elevatedCache = r.code === 0 && /S-1-16-(12288|16384)/.test(r.stdout)
    return this.elevatedCache
  }

  /** As tarefas existem e apontam para esta pasta e este Electron. */
  async taskInstalled(): Promise<boolean> {
    if (!this.windows) return false
    try {
      const info = JSON.parse(await readFile(join(this.dir, 'installed.json'), 'utf8')) as Installed
      if (info.execPath !== this.execPath || info.appPath !== this.appPath) return false
    } catch {
      return false
    }
    const r = await this.exec('schtasks', ['/Query', '/TN', TASK_APP])
    return r.code === 0
  }

  /** Cria as tarefas; o Windows mostra o pedido de permissão. */
  async install(): Promise<{ ok: boolean; error: string | null }> {
    if (!this.windows) return { ok: false, error: 'Só no Windows.' }
    await mkdir(this.dir, { recursive: true })
    const user = [process.env.USERDOMAIN, process.env.USERNAME].filter(Boolean).join('\\')
    if (!user) return { ok: false, error: 'Não consegui descobrir o usuário do Windows.' }
    const base = { user, execPath: this.execPath, appPath: this.appPath }
    await writeFile(join(this.dir, 'app.xml'), utf16(taskXml({ ...base, atLogon: false })))
    await writeFile(join(this.dir, 'login.xml'), utf16(taskXml({ ...base, atLogon: true })))
    const cmd = join(this.dir, 'install.cmd')
    await writeFile(cmd, INSTALL_CMD)
    const r = await this.exec('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-Command', ELEVATE_PS], {
      DC_INSTALL_CMD: cmd,
    })
    if (r.code !== 0) {
      let detail = ''
      try {
        detail = (await readFile(join(this.dir, 'install.log'), 'utf8')).trim().split(/\r?\n/).pop() ?? ''
      } catch {
        // sem log: a permissão foi recusada antes de rodar
      }
      return { ok: false, error: r.code === 1 && !detail ? 'O Windows não deu a permissão (você clicou em Não?).' : `Não consegui criar as tarefas (código ${r.code}). ${detail}`.trim() }
    }
    await writeFile(join(this.dir, 'installed.json'), JSON.stringify({ execPath: this.execPath, appPath: this.appPath, at: Date.now() } satisfies Installed))
    return { ok: true, error: null }
  }

  /** Abre o app pela tarefa (como administrador). */
  async runTask(): Promise<boolean> {
    const r = await this.exec('schtasks', ['/Run', '/TN', TASK_APP])
    return r.code === 0
  }

  /** Para testes e diagnóstico. */
  hasInstallMarker(): boolean {
    return existsSync(join(this.dir, 'installed.json'))
  }
}
