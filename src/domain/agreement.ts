import { compare, evaluate, type Review, type Rule } from '../../kit/scoring.ts'

export type Agreement = ReturnType<typeof compare> & {
  /** Shared rows by outcome. "Pass" means met, or clear for a penalty. */
  outcomes: { bothPass: number; onlyA: number; onlyB: number; neither: number }
  /** Agreement beyond chance. Null when chance alone would explain a perfect match. */
  kappa: number | null
  /** Score B minus score A, across shared rows only. */
  gap: number
}

const passes = (status: string) => status === 'met' || status === 'clear'

/** Adds an outcome table and Cohen's kappa to the engine's comparison. */
export function analyse(rules: readonly Rule[], a: Review, b: Review): Agreement {
  const base = compare(rules, a, b)
  const left = evaluate(rules, a).results
  const right = evaluate(rules, b).results
  const outcomes = { bothPass: 0, onlyA: 0, onlyB: 0, neither: 0 }
  left.forEach((item, i) => {
    const other = right[i]
    if (!other || item.status === 'unreviewed' || other.status === 'unreviewed') return
    const inA = passes(item.status)
    const inB = passes(other.status)
    outcomes[inA && inB ? 'bothPass' : inA ? 'onlyA' : inB ? 'onlyB' : 'neither']++
  })
  return {
    ...base,
    outcomes,
    kappa: cohensKappa(outcomes),
    gap: base.differences.reduce((sum, item) => sum + item.delta, 0),
  }
}

export function cohensKappa({ bothPass, onlyA, onlyB, neither }: Agreement['outcomes']): number | null {
  const n = bothPass + onlyA + onlyB + neither
  if (n === 0) return null
  const observed = (bothPass + neither) / n
  const passA = (bothPass + onlyA) / n
  const passB = (bothPass + onlyB) / n
  const expected = passA * passB + (1 - passA) * (1 - passB)
  return expected === 1 ? null : (observed - expected) / (1 - expected)
}
