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
  function setup(settings: { autoAccept: boolean; autoAcceptDelayMs: number }, current = { state: 'InProgress', playerResponse: 'None' }) {
    const client = new LcuClient(() => ({ ...settings, leagueInstallPath: '' }), () => {})
    const calls: string[] = []
    client.request = vi.fn(async (method: string, path: string) => {
      calls.push(`${method} ${path}`)
      return (method === 'GET' ? current : undefined) as never
    }) as typeof client.request
    const event = (data: unknown) => (client as any).handleEvent('/lol-matchmaking/v1/ready-check', 'Update', data)
    return { client, calls, event }
  }

  it('aceita quando o ready-check aparece', async () => {
    const { client, calls, event } = setup({ autoAccept: true, autoAcceptDelayMs: 0 })
    event({ state: 'InProgress', playerResponse: 'None' })
    await vi.waitFor(() => expect(calls).toContain('POST /lol-matchmaking/v1/ready-check/accept'))
    expect(client.getStatus().lastAutoAcceptAt).toBeTypeOf('number')
  })

  it('não aceita com o toggle desligado', async () => {
    const { calls, event } = setup({ autoAccept: false, autoAcceptDelayMs: 0 })
    event({ state: 'InProgress', playerResponse: 'None' })
    await new Promise((r) => setTimeout(r, 20))
    expect(calls).toEqual([])
  })

  it('não aceita se o jogador já recusou durante o atraso', async () => {
    const { calls, event } = setup({ autoAccept: true, autoAcceptDelayMs: 10 }, { state: 'InProgress', playerResponse: 'Declined' })
    event({ state: 'InProgress', playerResponse: 'None' })
    await new Promise((r) => setTimeout(r, 40))
    expect(calls).toEqual(['GET /lol-matchmaking/v1/ready-check'])
  })

  it('aceita só uma vez para eventos repetidos', async () => {
    const { calls, event } = setup({ autoAccept: true, autoAcceptDelayMs: 5 })
    event({ state: 'InProgress', playerResponse: 'None' })
    event({ state: 'InProgress', playerResponse: 'None' })
    await vi.waitFor(() => expect(calls.filter((c) => c.startsWith('POST'))).toHaveLength(1))
  })
})
