import source from '../../kit/rubric.json'
import { evaluate } from '../../kit/scoring.ts'

export type Basis = 'Prompt' | 'Judgment'

export type Criterion = {
  id: string
  label: string
  /** Wording from the AI-generated checklist. Null when the rule is an added penalty. */
  draft: string | null
  rule: string
  weight: number
  basis: Basis
  category: string
  rationale: string
}

export type Rubric = { prompt: string; criteria: readonly Criterion[] }

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function readText(row: Record<string, unknown>, key: string, where: string): string {
  const value = row[key]
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${where} needs text for "${key}".`)
  return value
}

/** Checks the shape of the source file once, so the rest of the app can trust it. */
export function parseRubric(data: unknown): Rubric {
  if (!isRecord(data) || !Array.isArray(data.criteria)) throw new Error('The rubric needs a prompt and criteria.')
  const criteria = data.criteria.map((row: unknown, index): Criterion => {
    const where = `Criterion ${index + 1}`
    if (!isRecord(row)) throw new Error(`${where} is not an object.`)
    const { basis, draft, weight } = row
    if (basis !== 'Prompt' && basis !== 'Judgment') throw new Error(`${where} has an unknown basis.`)
    if (draft !== null && typeof draft !== 'string') throw new Error(`${where} needs a draft or null.`)
    if (typeof weight !== 'number') throw new Error(`${where} needs a numeric weight.`)
    if ((draft === null) !== weight < 0) throw new Error(`${where} mixes up drafts and added penalties.`)
    return {
      id: readText(row, 'id', where),
      label: readText(row, 'label', where),
      draft,
      rule: readText(row, 'rule', where),
      weight,
      basis,
      category: readText(row, 'category', where),
      rationale: readText(row, 'rationale', where),
    }
  })
  return { prompt: readText(data, 'prompt', 'The rubric'), criteria }
}

export const RUBRIC = parseRubric(source)
export const RULES = RUBRIC.criteria
export const PROMPT = RUBRIC.prompt

export const isPenalty = (rule: { weight: number }) => rule.weight < 0

// evaluate() also rejects duplicate ids and out-of-range weights.
const empty = evaluate(RULES, {})

export const TOTALS = {
  rules: RULES.length,
  drafted: RULES.filter((rule) => rule.draft !== null).length,
  penalties: RULES.filter(isPenalty).length,
  /** Highest possible score. */
  available: empty.available,
  /** Lowest possible score: nothing earned and every penalty triggered. */
  floor: empty.low,
} as const

const index = new Map(RULES.map((rule) => [rule.id, rule]))

export function ruleById(id: string): Criterion {
  const rule = index.get(id)
  if (!rule) throw new Error(`Unknown rule ${id}`)
  return rule
}

export const FILTERS = [
  { id: 'all', label: 'All rules', test: () => true },
  { id: 'prompt', label: 'Prompt requirements', test: (rule: Criterion) => rule.basis === 'Prompt' },
  { id: 'judgment', label: 'Reviewer judgments', test: (rule: Criterion) => rule.basis === 'Judgment' },
  { id: 'penalty', label: 'Penalties', test: isPenalty },
] as const satisfies readonly { id: string; label: string; test: (rule: Criterion) => boolean }[]

export type FilterId = (typeof FILTERS)[number]['id']

/** +80 or −40, with a real minus sign. */
export const formatPoints = (points: number) =>
  points > 0 ? `+${points}` : points < 0 ? `−${Math.abs(points)}` : '0'

/** 485 or −40. For totals, where a plus sign would read as a change. */
export const formatScore = (score: number) => (score < 0 ? `−${Math.abs(score)}` : String(score))
