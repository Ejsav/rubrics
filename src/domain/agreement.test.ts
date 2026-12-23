import { describe, expect, it } from 'vitest'
import { analyse, cohensKappa } from './agreement.ts'
import { RULES } from './rubric.ts'

describe('agreement', () => {
  it('compares only rows both reviewers decided', () => {
    const result = analyse(RULES, { '01': 'met', '02': 'met', '13': 'clear' }, { '01': 'met', '13': 'triggered', '05': 'met' })
    expect([result.shared, result.agreed, result.gap]).toEqual([2, 1, -40])
    expect(result.outcomes).toEqual({ bothPass: 1, onlyA: 1, onlyB: 0, neither: 0 })
  })

  it('has nothing to say without shared rows', () => {
    const result = analyse(RULES, { '01': 'met' }, { '02': 'met' })
    expect([result.fraction, result.kappa, result.shared]).toEqual([null, null, 0])
  })

  it('matches a worked kappa example', () => {
    // 50 items: 20 yes/yes, 5 yes/no, 10 no/yes, 15 no/no. Observed 0.70, expected 0.50.
    expect(cohensKappa({ bothPass: 20, onlyA: 5, onlyB: 10, neither: 15 })).toBeCloseTo(0.4, 10)
  })

  it('reaches both ends of the scale and stays undefined when chance explains everything', () => {
    expect(cohensKappa({ bothPass: 3, onlyA: 0, onlyB: 0, neither: 3 })).toBe(1)
    expect(cohensKappa({ bothPass: 0, onlyA: 3, onlyB: 3, neither: 0 })).toBe(-1)
    expect(cohensKappa({ bothPass: 5, onlyA: 0, onlyB: 0, neither: 0 })).toBeNull()
  })

  it('counts outcomes in step with the engine', () => {
    const a = { '01': 'met', '09': 'missed', '13': 'triggered', '14': 'clear' } as const
    const b = { '01': 'missed', '09': 'missed', '13': 'clear', '14': 'clear' } as const
    const { outcomes, agreed, shared } = analyse(RULES, a, b)
    expect(outcomes.bothPass + outcomes.neither).toBe(agreed)
    expect(Object.values(outcomes).reduce((sum, n) => sum + n, 0)).toBe(shared)
  })
})
