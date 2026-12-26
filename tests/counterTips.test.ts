import { describe, expect, it } from 'vitest'
import { counterTipIds, counterTips } from '../shared/counterTips'

describe('dicas contra cada campeão', () => {
  it('todo campeão tem duas dicas curtas, com a tecla da habilidade', () => {
    const ids = counterTipIds()
    expect(ids.length).toBeGreaterThanOrEqual(173)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) {
      const tips = counterTips(id)
      expect(tips, id).toHaveLength(2)
      for (const t of tips) {
        expect('PQWER', id).toContain(t.key)
        expect(t.text.length, `${id}: ${t.text}`).toBeLessThanOrEqual(75)
        expect(t.text.endsWith('.'), `${id}: ${t.text}`).toBe(true)
      }
    }
  })
  it('campeão novo, sem dica, não quebra', () => {
    expect(counterTips('CampeaoNovo')).toEqual([])
  })
})
