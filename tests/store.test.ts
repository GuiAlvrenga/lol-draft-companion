import { describe, expect, it } from 'vitest'
import { normalize } from '../electron/services/localStore'
import { reorderPool } from '../src/store/appStore'
import { toAccelerator } from '../src/lib/accelerator'
import type { PoolEntry } from '../shared/types'

const e = (championKey: string, tier: 1 | 2 | 3): PoolEntry => ({ championKey, tier, lanes: ['MIDDLE'], tags: [], conditions: [], addedAt: 1 })

describe('normalize', () => {
  it('preenche padrões e limpa dados inválidos', () => {
    const d = normalize({ pool: [e('268', 1), e('268', 2), { championKey: 5 } as never, { ...e('1', 1), tier: 9 as never }], settings: { autoAcceptDelayMs: 99999 } as never })
    expect(d.pool.map((p) => [p.championKey, p.tier])).toEqual([['268', 1], ['1', 1]])
    expect(d.settings.overlayShortcut).toBe('Ctrl+X')
    expect(d.settings.autoAcceptDelayMs).toBe(10000)
  })
})

describe('reorderPool', () => {
  const pool = [e('a', 1), e('b', 1), e('c', 2)]
  it('move para o fim de outro tier', () => {
    expect(reorderPool(pool, 'a', 2).map((p) => `${p.championKey}${p.tier}`)).toEqual(['b1', 'c2', 'a2'])
  })
  it('move para antes de outro card', () => {
    expect(reorderPool(pool, 'c', 1, 'a').map((p) => `${p.championKey}${p.tier}`)).toEqual(['c1', 'a1', 'b1'])
  })
})

describe('toAccelerator', () => {
  const k = (code: string, mods: Partial<Record<'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey', boolean>> = {}) =>
    toAccelerator({ ctrlKey: false, altKey: false, shiftKey: false, metaKey: false, code, ...mods })
  it('gera o atalho no formato do Electron', () => {
    expect(k('KeyX', { ctrlKey: true })).toBe('Ctrl+X')
    expect(k('Digit2', { ctrlKey: true, shiftKey: true })).toBe('Ctrl+Shift+2')
    expect(k('F9')).toBe('F9')
  })
  it('recusa letra sem modificador', () => {
    expect(k('KeyQ')).toBeNull()
  })
})
