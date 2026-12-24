import https from 'node:https'
import type { LiveGameData } from './threatEngine'

/**
 * Live Client Data API: endpoint oficial que o jogo abre em 127.0.0.1:2999
 * durante a partida (certificado próprio da Riot, por isso a verificação é desligada
 * só para este endereço local).
 */
export class LiveClientApi {
  private readonly agent = new https.Agent({ rejectUnauthorized: false, keepAlive: true })

  constructor(private readonly baseUrl = process.env.LIVE_CLIENT_URL ?? 'https://127.0.0.1:2999') {}

  /** Dados completos da partida, ou null se não há partida rolando. */
  allGameData(): Promise<LiveGameData | null> {
    return new Promise((resolve) => {
      const req = https.get(`${this.baseUrl}/liveclientdata/allgamedata`, { agent: this.agent, timeout: 1500 }, (res) => {
        const chunks: Buffer[] = []
        res.on('data', (c: Buffer) => chunks.push(c))
        res.on('end', () => {
          if (res.statusCode !== 200) return resolve(null)
          try {
            const data = JSON.parse(Buffer.concat(chunks).toString('utf8')) as LiveGameData & { errorCode?: string; activePlayer?: { error?: string } }
            // Na tela de carregamento a API responde com erro ou sem jogadores.
            // Em replay e espectador não existe jogador ativo: não é partida sua.
            resolve(data.errorCode || data.activePlayer?.error || !data.allPlayers?.length ? null : data)
          } catch {
            resolve(null)
          }
        })
      })
      req.on('timeout', () => req.destroy())
      req.on('error', () => resolve(null))
    })
  }
}
