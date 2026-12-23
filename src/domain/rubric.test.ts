import { describe, expect, it } from 'vitest'
import { FILTERS, formatPoints, formatScore, parseRubric, RULES, RUBRIC, TOTALS } from './rubric.ts'

const count = (id: string) => RULES.filter((FILTERS.find((filter) => filter.id === id) ?? FILTERS[0]).test).length

describe('rubric data', () => {
  it('derives every total from the supplied file', () => {
    expect(TOTALS).toEqual({ rules: 14, drafted: 12, penalties: 2, available: 545, floor: -120 })
  })

  it('keeps the supplied order', () => {
    expect(RULES.map((rule) => rule.id)).toEqual([...RULES.map((rule) => rule.id)].sort())
  })

  it('counts each filter from the data', () => {
    expect([count('all'), count('prompt'), count('judgment'), count('penalty')]).toEqual([14, 9, 5, 2])
  })

  it('formats signs with a real minus', () => {
    expect([formatPoints(80), formatPoints(-40), formatPoints(0), formatScore(485), formatScore(-120)]).toEqual([
      '+80',
      '−40',
      '0',
      '485',
      '−120',
    ])
  })
})

describe('parseRubric', () => {
  const [first] = RUBRIC.criteria
  const withRow = (change: object) => ({ prompt: 'x', criteria: [{ ...first, ...change }] })

  it.each([
    ['no criteria', { prompt: 'x' }],
    ['an unknown basis', withRow({ basis: 'Guess' })],
    ['a text weight', withRow({ weight: '80' })],
    ['an empty rule', withRow({ rule: ' ' })],
    ['a penalty that claims a draft', withRow({ weight: -10 })],
    ['a positive rule without a draft', withRow({ draft: null })],
  ])('rejects %s', (_, data) => {
    expect(() => parseRubric(data)).toThrow()
  })
})
