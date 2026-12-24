import { describe, expect, it, vi } from 'vitest'
import { LcuClient, parseCommandLine, parseLockfile } from '../electron/services/lcuClient'

describe('parseLockfile', () => {
  it('lê porta, senha e protocolo', () => {
    expect(parseLockfile('LeagueClient:12345:54321:AbC-dEf_123:https\n')).toEqual({ port: 54321, password: 'AbC-dEf_123', protocol: 'https' })
  })
  it('rejeita conteúdo inválido', () => {
    expect(parseLockfile('')).toBeNull()
    expect(parseLockfile('LeagueClient:1:abc:x:https')).toBeNull()
  })
})

describe('parseCommandLine', () => {
  it('extrai credenciais do LeagueClientUx', () => {
    const cmd =
      '"C:/Riot Games/League of Legends/LeagueClientUx.exe" "--riotclient-auth-token=zzz" "--app-port=61234" "--remoting-auth-token=Tok3n_-x" "--install-directory=C:\\Riot Games\\League of Legends" "--app-name=LeagueClient"'
    expect(parseCommandLine(cmd)).toEqual({ port: 61234, password: 'Tok3n_-x', protocol: 'https', installDir: 'C:\\Riot Games\\League of Legends' })
  })
  it('retorna null sem porta', () => {
    expect(parseCommandLine('LeagueClientUx.exe --remoting-auth-token=x')).toBeNull()
  })
})

describe('Auto-Accept', () => {
  /** Cliente falso: guarda a resposta e pode falhar nas primeiras tentativas de aceitar. */
  function setup(settings: { autoAccept: boolean; autoAcceptDelayMs: number }, opts: { response?: string; failPosts?: number } = {}) {
    const logs: string[] = []
    const client = new LcuClient(() => ({ ...settings, leagueInstallPath: '' }), () => {}, () => {}, (m) => logs.push(m))
    const calls: string[] = []
    const rc = { state: 'InProgress', playerResponse: opts.response ?? 'None' }
    let fails = opts.failPosts ?? 0
    client.request = vi.fn(async (method: string, path: string) => {
      calls.push(`${method} ${path}`)
      if (method === 'POST') {
        if (fails-- > 0) throw new Error('LCU 500')
        rc.playerResponse = 'Accepted'
        return undefined as never
      }
      return { ...rc } as never
    }) as typeof client.request
    const fire = (uri: string, data: unknown) => (client as unknown as { handleEvent(u: string, t: string, d: unknown): void }).handleEvent(uri, 'Update', data)
    const event = (data: unknown) => fire('/lol-matchmaking/v1/ready-check', data)
    const phase = (p: string) => fire('/lol-gameflow/v1/gameflow-phase', p)
    const posts = () => calls.filter((c) => c === 'POST /lol-matchmaking/v1/ready-check/accept').length
    return { client, calls, event, phase, posts, logs }
  }
  const pending = { state: 'InProgress', playerResponse: 'None' }

  it('aceita quando o ready-check aparece e confirma com o cliente', async () => {
    const { client, event, posts } = setup({ autoAccept: true, autoAcceptDelayMs: 0 })
    event(pending)
    await vi.waitFor(() => expect(client.getStatus().lastAutoAcceptAt).toBeTypeOf('number'), { timeout: 3000 })
    expect(posts()).toBe(1)
  })

  it('aceita só pela mudança de fase, mesmo sem o evento do ready-check', async () => {
    const { phase, posts } = setup({ autoAccept: true, autoAcceptDelayMs: 0 })
    phase('ReadyCheck')
    await vi.waitFor(() => expect(posts()).toBe(1))
  })

  it('tenta de novo quando o cliente recusa a primeira tentativa', async () => {
    const { client, event, posts } = setup({ autoAccept: true, autoAcceptDelayMs: 0 }, { failPosts: 1 })
    event(pending)
    await vi.waitFor(() => expect(client.getStatus().lastAutoAcceptAt).toBeTypeOf('number'), { timeout: 4000 })
    expect(posts()).toBe(2)
  })

  it('não aceita com o toggle desligado', async () => {
    const { calls, event, phase } = setup({ autoAccept: false, autoAcceptDelayMs: 0 })
    event(pending)
    phase('ReadyCheck')
    await new Promise((r) => setTimeout(r, 20))
    expect(calls).toEqual([])
  })

  it('não aceita se o jogador já recusou durante o atraso', async () => {
    const { calls, event } = setup({ autoAccept: true, autoAcceptDelayMs: 10 }, { response: 'Declined' })
    event(pending)
    await new Promise((r) => setTimeout(r, 40))
    expect(calls).toEqual(['GET /lol-matchmaking/v1/ready-check'])
  })

  it('aceita só uma vez para eventos repetidos', async () => {
    const { event, phase, posts } = setup({ autoAccept: true, autoAcceptDelayMs: 5 })
    event(pending)
    event(pending)
    phase('ReadyCheck')
    await new Promise((r) => setTimeout(r, 900))
    expect(posts()).toBe(1)
  })
})
