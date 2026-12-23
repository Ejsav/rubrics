import { describe, expect, it } from 'vitest'
import { choicesFor, scoreEntries, toReview } from '../state/reviews.ts'
import { analyse } from './agreement.ts'
import { ruleById, RULES } from './rubric.ts'
import { LESSONS, SIMULATED } from './sample.ts'

describe('simulated reviews', () => {
  const result = analyse(RULES, toReview(SIMULATED.A), toReview(SIMULATED.B))

  it('uses statuses that fit each rule', () => {
    for (const entries of [SIMULATED.A, SIMULATED.B])
      for (const [id, { status }] of Object.entries(entries)) expect(choicesFor(ruleById(id))).toContain(status)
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

  it('explains each disagreement and no others', () => {
    expect(Object.keys(LESSONS).sort()).toEqual(result.differences.map(({ id }) => id))
  })

  it('leaves review B provisional', () => {
    expect(scoreEntries(SIMULATED.A)).toMatchObject({ complete: true, net: 495 })
    expect(scoreEntries(SIMULATED.B)).toMatchObject({ complete: false, reviewed: 13, net: 405 })
  })
})
