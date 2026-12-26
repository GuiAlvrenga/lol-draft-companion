import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { LocalStore } from '../electron/services/localStore'
import { mainAccountId, matchesOf, upsertAccount } from '../shared/accounts'
import { mergeMatches } from '../shared/personal'
import type { MatchRecord } from '../shared/types'

const rec = (o: Partial<MatchRecord>): MatchRecord => ({
  at: 1e12, championKey: '222', lane: 'BOTTOM', enemyKey: '145', win: true, kills: 1, deaths: 1, assists: 1, cs: 200, durationSec: 1800, buildLabel: null, ...o,
})
const acc = (id: string, name = id) => ({ id, name, tag: 'BR1', icon: 1 })

describe('contas', () => {
  it('a principal é a primeira até você escolher outra', () => {
    const accounts = [acc('a'), acc('b')]
    expect(mainAccountId({ accounts, mainAccount: null })).toBe('a')
    expect(mainAccountId({ accounts, mainAccount: 'b' })).toBe('b')
    expect(mainAccountId({ accounts, mainAccount: 'sumiu' })).toBe('a')
    expect(mainAccountId({ accounts: [], mainAccount: null })).toBeNull()
  })

  it('separa as partidas; as sem conta contam como da principal', () => {
    const m = [rec({ at: 1, account: 'a' }), rec({ at: 2, account: 'b' }), rec({ at: 3 })]
    expect(matchesOf(m, 'a', 'a').map((x) => x.at)).toEqual([1, 3])
    expect(matchesOf(m, 'b', 'a').map((x) => x.at)).toEqual([2])
    expect(matchesOf([rec({ at: 9 })], null, null)).toHaveLength(1)
  })

  it('trocar de nome não cria outra conta', () => {
    const list = upsertAccount([acc('a', 'Velho')], acc('a', 'Novo'))
    expect(list).toEqual([acc('a', 'Novo')])
    expect(upsertAccount(list, acc('a', 'Novo'))).toBe(list)
  })

  it('a partida com PDL herda a conta da mesma partida lida do cliente', () => {
    const lp = { queue: 'SOLO' as const, before: { tier: 'GOLD', division: 'I', lp: 10 }, after: null, delta: 20 }
    const [m] = mergeMatches([rec({ at: 1e12 + 60_000, lp })], [rec({ gameId: 7, account: 'b' })])
    expect(m).toMatchObject({ account: 'b', gameId: 7, lp: { delta: 20 } })
  })

  it('guarda contas e identifica as partidas antigas quando a conta entra', () => {
    const dir = mkdtempSync(join(tmpdir(), 'contas-'))
    const s = new LocalStore(dir)
    s.addImported([rec({ gameId: 1, at: 1e12 }), rec({ gameId: 2, at: 1e12 + 1e7 })])
    s.seeAccount(acc('a'))
    s.seeAccount(acc('b'))
    s.tagAccount([2], 'b')
    s.setMainAccount('b')
    s.setMainAccount('não existe')
    expect(s.get().imported.map((r) => [r.gameId, r.account])).toEqual([[2, 'b'], [1, undefined]])
    expect(new LocalStore(dir).get()).toMatchObject({ accounts: [acc('a'), acc('b')], mainAccount: 'b' })
  })
})
