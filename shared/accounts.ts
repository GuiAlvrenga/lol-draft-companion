import type { Account, MatchRecord, StoreData } from './types'

/** A sua conta principal: a que você marcou ou, sem escolha, a primeira que o app viu. */
export function mainAccountId(data: Pick<StoreData, 'accounts' | 'mainAccount'>): string | null {
  return data.accounts.some((a) => a.id === data.mainAccount) ? data.mainAccount : (data.accounts[0]?.id ?? null)
}

/** Partidas de uma conta. As antigas, sem conta conhecida, contam como da principal. */
export function matchesOf(matches: MatchRecord[], accountId: string | null, mainId: string | null): MatchRecord[] {
  return matches.filter((m) => (m.account ?? mainId) === accountId)
}

/** Guarda a conta que entrou no cliente (nova, ou com nome e ícone atualizados). Devolve a mesma lista se nada mudou. */
export function upsertAccount(accounts: Account[], acc: Account): Account[] {
  const cur = accounts.find((a) => a.id === acc.id)
  if (!cur) return [...accounts, acc]
  if (cur.name === acc.name && cur.tag === acc.tag && cur.icon === acc.icon) return accounts
  return accounts.map((a) => (a.id === acc.id ? acc : a))
}
