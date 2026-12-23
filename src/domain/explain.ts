import type { Status } from '../../kit/scoring.ts'
import { isPenalty, ruleById } from './rubric.ts'
import type { Example, ScenarioResult } from './scenario.ts'
import { DAY_MINUTES, isWeekday, toMinutes, weekday } from './time.ts'
import { conflictsFor, type Span } from './timeline.ts'

/** The only rules the scenario can change. Everything else is assumed to pass. */
export const LIVE_RULES = ['09', '13', '14'] as const
export type LiveRuleId = (typeof LIVE_RULES)[number]

/** Why a live rule passed or failed, as facts. Each language turns these into a sentence. */
export type Reason =
  | { kind: 'work-overlap'; minutes: number; /** Whose work hours were touched. */ days: readonly number[] }
  | { kind: 'no-work-day'; day: number }
  | { kind: 'ends-as-work-starts' }
  | { kind: 'starts-as-work-ends' }
  | { kind: 'outside-work' }
  | { kind: 'night-overlap'; minutes: number }
  | { kind: 'ends-as-night-starts' }
  | { kind: 'starts-as-night-ends' }
  | { kind: 'outside-night' }
  | { kind: 'early-5k' }
  | { kind: 'no-early-5k' }

export type Finding = {
  id: LiveRuleId
  status: Status
  points: number
  weight: number
  /** True when this rule costs the plan points. */
  active: boolean
  reason: Reason
}

export const sessionSpan = ({ start, minutes }: Pick<Example, 'start' | 'minutes'>): Span => {
  const from = toMinutes(start)
  return { from, to: from + minutes }
}

function workReason(example: Example, minutes: number): Reason {
  const session = sessionSpan(example)
  if (minutes > 0) {
    const days = conflictsFor(example.day, session)
      .filter((zone) => zone.kind === 'work')
      .map((zone) => weekday(example.day + zone.offset))
    return { kind: 'work-overlap', minutes, days }
  }
  const lastDay = example.day + Math.floor((session.to - 1) / DAY_MINUTES)
  if (!isWeekday(example.day) && !isWeekday(lastDay)) return { kind: 'no-work-day', day: example.day }
  if (session.to % DAY_MINUTES === 540) return { kind: 'ends-as-work-starts' }
  if (session.from === 1020) return { kind: 'starts-as-work-ends' }
  return { kind: 'outside-work' }
}

function nightReason(example: Example, minutes: number): Reason {
  if (minutes > 0) return { kind: 'night-overlap', minutes }
  const { from, to } = sessionSpan(example)
  if (to === 1380) return { kind: 'ends-as-night-starts' }
  if (from === 300) return { kind: 'starts-as-night-ends' }
  return { kind: 'outside-night' }
}

/** One finding per live rule, in rubric order. */
export function explain(example: Example, { score, evidence }: ScenarioResult): Finding[] {
  const reasons: Record<LiveRuleId, Reason> = {
    '09': workReason(example, evidence.work),
    '13': nightReason(example, evidence.night),
    '14': { kind: example.early5k ? 'early-5k' : 'no-early-5k' },
  }
  return LIVE_RULES.map((id) => {
    const rule = ruleById(id)
    const result = score.results.find((item) => item.id === id)
    if (!result) throw new Error(`Rule ${id} was not scored.`)
    return {
      id,
      status: result.status,
      points: result.points,
      weight: rule.weight,
      active: isPenalty(rule) ? result.points < 0 : result.points === 0,
      reason: reasons[id],
    }
  })
}

/** Rules worth showing first: anything costing points, or the work-hours rule when all is well. */
export const headlineFindings = (findings: readonly Finding[]) => {
  const active = findings.filter((finding) => finding.active)
  return active.length ? active : findings.filter((finding) => finding.id === '09')
}
