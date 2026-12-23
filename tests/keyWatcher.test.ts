import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import type { ChildProcess } from 'node:child_process'
import { describe, expect, it, vi } from 'vitest'
import { encodePowerShell, KeyWatcher, parseAccelerator, watcherScript } from '../electron/services/keyWatcher'

function fakeChild() {
  const c = new EventEmitter() as EventEmitter & { stdout: PassThrough; stderr: PassThrough; killed: boolean; kill: () => void }
  c.stdout = new PassThrough()
  c.stderr = new PassThrough()
  c.killed = false
  c.kill = () => {
    c.killed = true
    c.emit('exit', null)
  }
  return c
}

describe('keyWatcher', () => {
  it('entende os atalhos do Electron', () => {
    expect(parseAccelerator('Ctrl+X')).toEqual({ mods: [0x11], key: 0x58 })
    expect(parseAccelerator('CommandOrControl+Shift+F12')).toEqual({ mods: [0x11, 0x10], key: 0x7b })
    expect(parseAccelerator('Alt+Space')).toEqual({ mods: [0x12], key: 0x20 })
    expect(parseAccelerator('Ctrl+Num5')).toEqual({ mods: [0x11], key: 0x65 })
    expect(parseAccelerator('Ctrl+X+Y')).toBeNull()
    expect(parseAccelerator('Ctrl')).toBeNull()
    expect(parseAccelerator('Ctrl+MediaPlayPause')).toBeNull()
  })

  it('o script lê as teclas sem compilar arquivo e sai quando o app fecha', () => {
    const s = watcherScript([0x11], 0x58, 1234)
    expect(s).toContain('DefinePInvokeMethod("GetAsyncKeyState", "user32.dll"')
    expect(s).not.toContain('Add-Type')
    expect(s).toContain('$mods = @(17)')
    expect(s).toContain('$key = 88')
    expect(s).toContain('Get-Process -Id $parent')
    expect(Buffer.from(encodePowerShell('ok'), 'base64').toString('utf16le')).toBe('ok')
  })

  it('cada "hit" do PowerShell vira um aperto; parar não reabre', async () => {
    const children: ReturnType<typeof fakeChild>[] = []
    const hit = vi.fn()
    const w = new KeyWatcher(hit, () => {}, (() => {
      const c = fakeChild()
      children.push(c)
      return c as unknown as ChildProcess
    }), 'win32')
    w.start('Ctrl+X')
    w.start('Ctrl+X') // já está rodando com o mesmo atalho
    expect(children).toHaveLength(1)
    children[0].stdout.write('mode FullLanguage\nready\nhit\nhit\n')
    await new Promise((r) => setTimeout(r, 10))
    expect(hit).toHaveBeenCalledTimes(2)
    w.stop()
    expect(children[0].killed).toBe(true)
    await new Promise((r) => setTimeout(r, 2100))
    expect(children).toHaveLength(1)
  })

  it('fora do Windows não abre nada', () => {
    const spawner = vi.fn()
    new KeyWatcher(() => {}, () => {}, spawner as never, 'linux').start('Ctrl+X')
    expect(spawner).not.toHaveBeenCalled()
  })
})
