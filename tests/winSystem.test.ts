import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ELEVATE_PS, INSTALL_CMD, TASK_APP, taskXml, utf16, WinSystem, type Exec } from '../electron/services/winSystem'

const spec = { user: 'PC\\Gui', execPath: 'C:\\lol-draft-companion-main\\node_modules\\electron\\dist\\electron.exe', appPath: 'C:\\lol-draft-companion-main', atLogon: false }

describe('winSystem', () => {
  it('monta a tarefa manual como administrador, sem gatilho', () => {
    const x = taskXml(spec)
    expect(x).toContain('<RunLevel>HighestAvailable</RunLevel>')
    expect(x).toContain('<Triggers />')
    expect(x).toContain('<Arguments>C:\\lol-draft-companion-main --from-task</Arguments>')
    expect(x).toContain('<DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>')
    expect(x).toContain('<ExecutionTimeLimit>PT0S</ExecutionTimeLimit>')
    expect(x).toContain('<MultipleInstancesPolicy>Parallel</MultipleInstancesPolicy>')
  })

  it('a tarefa de entrar no Windows abre escondido e põe aspas em caminho com espaço', () => {
    const x = taskXml({ ...spec, atLogon: true, appPath: 'C:\\Jogos\\LoL Draft & Cia' })
    expect(x).toContain('<LogonTrigger>')
    expect(x).toContain('<UserId>PC\\Gui</UserId>')
    expect(x).toContain('<Arguments>&quot;C:\\Jogos\\LoL Draft &amp; Cia&quot; --from-task --hidden</Arguments>')
  })

  it('grava o XML em UTF-16 com BOM', () => {
    const b = utf16('<a>é</a>')
    expect([...b.subarray(0, 2)]).toEqual([0xff, 0xfe])
    expect(b.subarray(2).toString('utf16le')).toBe('<a>é</a>')
  })

  it('o script de instalação só tem ASCII e cria as duas tarefas', () => {
    expect(/^[\x00-\x7f]*$/.test(INSTALL_CMD)).toBe(true)
    expect(INSTALL_CMD.match(/schtasks \/Create/g)).toHaveLength(2)
    expect(ELEVATE_PS).toContain('-Verb RunAs')
    expect(ELEVATE_PS).toContain("$ErrorActionPreference = 'Stop'")
  })

  it('instala, confere e reconhece administrador', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'win-'))
    const calls: string[] = []
    const exec: Exec = async (file, args, env) => {
      calls.push(`${file} ${args.join(' ')}`)
      if (file === 'whoami') return { code: 0, stdout: 'Mandatory Label\\High Mandatory Level Label S-1-16-12288' }
      if (file === 'powershell.exe') {
        expect(env?.DC_INSTALL_CMD).toBe(join(dir, 'tasks', 'install.cmd'))
        return { code: 0, stdout: '' }
      }
      return { code: 0, stdout: '' }
    }
    process.env.USERDOMAIN = 'PC'
    process.env.USERNAME = 'Gui'
    const w = new WinSystem(dir, spec.execPath, spec.appPath, exec, 'win32')
    expect(await w.taskInstalled()).toBe(false)
    expect(await w.install()).toEqual({ ok: true, error: null })
    expect(readFileSync(join(dir, 'tasks', 'app.xml')).subarray(2).toString('utf16le')).toContain(spec.execPath)
    expect(await w.taskInstalled()).toBe(true)
    expect(calls).toContain(`schtasks /Query /TN ${TASK_APP}`)
    expect(await w.isElevated()).toBe(true)

    // Pasta mudou de lugar: as tarefas antigas não servem mais.
    const moved = new WinSystem(dir, spec.execPath, 'D:\\outra', exec, 'win32')
    expect(await moved.taskInstalled()).toBe(false)
  })

  it('permissão recusada vira mensagem clara', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'win-'))
    const exec: Exec = async (file) => (file === 'powershell.exe' ? { code: 1, stdout: '' } : { code: 0, stdout: '' })
    const w = new WinSystem(dir, spec.execPath, spec.appPath, exec, 'win32')
    const r = await w.install()
    expect(r.ok).toBe(false)
    expect(r.error).toMatch(/permissão/)
    expect(await w.taskInstalled()).toBe(false)
  })

  it('fora do Windows não faz nada', async () => {
    const w = new WinSystem(tmpdir(), 'x', 'y', async () => ({ code: 0, stdout: 'S-1-16-12288' }), 'linux')
    expect(await w.isElevated()).toBe(false)
    expect(await w.taskInstalled()).toBe(false)
  })
})
