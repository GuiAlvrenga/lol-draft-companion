import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { isNewer, Updater } from '../electron/services/updater'

const sha = (s: string) => createHash('sha256').update(s).digest('hex')

function server(version: string, files: Record<string, string>, corrupt = false, pinned = false) {
  const manifest = { version, builtAt: '', files: Object.entries(files).map(([path, body]) => ({ path, size: body.length, sha256: sha(body) })) }
  return async (url: string) => {
    if (url.startsWith('https://api.github.com/')) return pinned ? Response.json({ sha: 'a'.repeat(40) }) : new Response('', { status: 403 })
    // Com commit fixo, só responde pelo endereço do commit.
    if (pinned && url.includes('/release/')) return new Response('', { status: 404 })
    const path = new URL(url).pathname.replace(/^.*\/(release|a{40})\/out\//, '')
    if (path === 'version.json') return Response.json(manifest)
    if (path in files) return new Response(corrupt ? 'x' : files[path])
    return new Response('', { status: 404 })
  }
}

describe('updater', () => {
  it('compara versões', () => {
    expect(isNewer('1.1.0', '1.0.9')).toBe(true)
    expect(isNewer('1.0.2', '1.0.2')).toBe(false)
    expect(isNewer('1.0.10', '1.0.9')).toBe(true)
  })

  it('baixa, confere e marca a versão nova como atual', async () => {
    const dir = join(tmpdir(), `upd-${Math.random()}`)
    const states: string[] = []
    const u = new Updater(dir, '1.0.2', server('1.1.0', { 'main/main.js': 'console.log(1)', 'renderer/index.html': '<html>' }), (s) => states.push(s.state))
    const st = await u.check()
    expect(st.state).toBe('ready')
    expect(readFileSync(join(dir, 'updates', '1.1.0', 'main', 'main.js'), 'utf8')).toBe('console.log(1)')
    expect(JSON.parse(readFileSync(join(dir, 'updates', '1.1.0', 'package.json'), 'utf8')).type).toBe('module')
    expect(JSON.parse(readFileSync(join(dir, 'updates', 'current.json'), 'utf8')).version).toBe('1.1.0')
    expect(states).toContain('downloading')
  })

  it('baixa pelo commit do branch release (manifesto e arquivos sempre batem)', async () => {
    const dir = join(tmpdir(), `upd-${Math.random()}`)
    const u = new Updater(dir, '1.0.2', server('1.1.0', { 'main/main.js': 'pinned' }, false, true), () => {})
    expect((await u.check()).state).toBe('ready')
    expect(readFileSync(join(dir, 'updates', '1.1.0', 'main', 'main.js'), 'utf8')).toBe('pinned')
  })

  it('não faz nada se já está na mais nova', async () => {
    const u = new Updater(join(tmpdir(), `upd-${Math.random()}`), '1.1.0', server('1.1.0', {}), () => {})
    expect((await u.check()).state).toBe('upToDate')
  })

  it('recusa arquivo corrompido e não troca a versão', async () => {
    const dir = join(tmpdir(), `upd-${Math.random()}`)
    const u = new Updater(dir, '1.0.2', server('1.1.0', { 'main/main.js': 'ok' }, true), () => {})
    const st = await u.check()
    expect(st.state).toBe('error')
    expect(existsSync(join(dir, 'updates', 'current.json'))).toBe(false)
  })
})
