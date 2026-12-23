import { describe, expect, it } from 'vitest'
import { choicesFor, scoreEntries, toReview } from '../state/reviews.ts'
import { analyse } from './agreement.ts'
import { ruleById, RULES } from './rubric.ts'
import { simulatedReviews } from './sample.ts'

describe('simulated reviews', () => {
  const { A, B } = simulatedReviews({ a: { '01': 'Seen' }, b: {} })
  const result = analyse(RULES, toReview(A), toReview(B))

  it('uses statuses that fit each rule', () => {
    for (const entries of [A, B])
      for (const [id, entry] of Object.entries(entries)) expect(choicesFor(ruleById(id))).toContain(entry.status)
  })

  it('carries the notes it is given and leaves the rest blank', () => {
    expect([A['01']?.note, A['02']?.note, B['01']?.note]).toEqual(['Seen', '', ''])
  })

  it('compares only the rules both sides decided', () => {
    expect(result.shared).toBe(13)
    expect(result.agreed).toBe(10)
    expect(result.differences.map(({ id, delta }) => [id, delta])).toEqual([
      ['03', -80],
      ['07', -30],
      ['13', 40],
    ])
    expect(result.gap).toBe(-70)
  })

  it('puts something in every cell of the outcome table', () => {
    expect(result.outcomes).toEqual({ bothPass: 9, onlyA: 2, onlyB: 1, neither: 1 })
    expect(result.kappa).toBeCloseTo(0.264, 3)
  })

  it('leaves review B provisional', () => {
    expect(scoreEntries(A)).toMatchObject({ complete: true, net: 495 })
    expect(scoreEntries(B)).toMatchObject({ complete: false, reviewed: 13, net: 405 })
  })
})
