import type { Status } from '../../kit/scoring.ts'
import { isPenalty, ruleById, TOTALS } from './rubric.ts'
import type { Example, ScenarioResult } from './scenario.ts'
import { DAY_MINUTES, dayName, formatRange, isWeekday, plural, toMinutes } from './time.ts'
import { conflictsFor, type Span } from './timeline.ts'

/** The only rules the scenario can change. Everything else is assumed to pass. */
export const LIVE_RULES = ['09', '13', '14'] as const

export type Finding = {
  id: string
  label: string
  status: Status
  points: number
  weight: number
  /** True when this rule costs the plan points. */
  active: boolean
  reason: string
  effect: string
}

export const sessionSpan = ({ start, minutes }: Pick<Example, 'start' | 'minutes'>): Span => {
  const from = toMinutes(start)
  return { from, to: from + minutes }
}

/** "8:45 to 9:15 AM", with the end day named when the run crosses midnight. */
export function describeSlot(example: Example): string {
  const { from, to } = sessionSpan(example)
  return to >= DAY_MINUTES ? `${formatRange(from, to)} ${dayName(example.day + 1)}` : formatRange(from, to)
}

const fall = (minutes: number) => `${plural(minutes, 'minute')} of this run ${minutes === 1 ? 'falls' : 'fall'}`

function workReason(example: Example, minutes: number): string {
  const session = sessionSpan(example)
  if (minutes > 0) {
    const days = conflictsFor(example.day, session)
      .filter((zone) => zone.kind === 'work')
      .map((zone) => `${dayName(example.day + zone.offset)}’s`)
    return `${fall(minutes)} inside ${days.join(' and ')} work hours.`
  }
  const lastDay = example.day + Math.floor((session.to - 1) / DAY_MINUTES)
  if (!isWeekday(example.day) && !isWeekday(lastDay)) return `${dayName(example.day)} has no work hours to run into.`
  if (session.to % DAY_MINUTES === 540) return 'The run ends at 9 AM, right as work starts. That still fits.'
  if (session.from === 1020) return 'The run starts at 5 PM, right as work ends. That still fits.'
  return 'The whole run falls outside weekday work hours.'
}

function nightReason(example: Example, minutes: number): string {
  if (minutes > 0) return `${fall(minutes)} between 11 PM and 5 AM.`
  const { from, to } = sessionSpan(example)
  if (to === 1380) return 'The run ends at 11 PM, right as the overnight window opens. That stays clear.'
  if (from === 300) return 'The run starts at 5 AM, right as the overnight window closes. That stays clear.'
  return 'No part of the run falls between 11 PM and 5 AM.'
}

const earlyReason = (early: boolean) =>
  early ? 'The sample plan asks for a run of 5 km or more before week 4.' : 'No run of 5 km or more appears before week 4.'

function effectOf(weight: number, points: number): string {
  if (weight < 0) return points < 0 ? `Subtracts ${Math.abs(points)} points` : 'Subtracts nothing'
  return points > 0 ? `Earns all ${weight} points` : `Earns 0 of ${weight} points`
}

/** One plain-English finding per live rule, in rubric order. */
export function explain(example: Example, { score, evidence }: ScenarioResult): Finding[] {
  const reasons: Record<(typeof LIVE_RULES)[number], string> = {
    '09': workReason(example, evidence.work),
    '13': nightReason(example, evidence.night),
    '14': earlyReason(example.early5k),
  }
  return LIVE_RULES.map((id) => {
    const rule = ruleById(id)
    const result = score.results.find((item) => item.id === id)
    if (!result) throw new Error(`Rule ${id} was not scored.`)
    return {
      id,
      label: rule.label,
      status: result.status,
      points: result.points,
      weight: rule.weight,
      active: isPenalty(rule) ? result.points < 0 : result.points === 0,
      reason: reasons[id],
      effect: effectOf(rule.weight, result.points),
    }
  })
}

/** Rules worth showing first: anything costing points, or the work-hours rule when all is well. */
export const headlineFindings = (findings: readonly Finding[]) => {
  const active = findings.filter((finding) => finding.active)
  return active.length ? active : findings.filter((finding) => finding.id === '09')
}

/** Full sentence for screen readers and image descriptions. */
export function announce(result: ScenarioResult, findings: readonly Finding[]): string {
  const reasons = headlineFindings(findings).map((item) => `Rule ${item.id}: ${item.reason} ${item.effect}.`)
  return `Score ${result.score.net} of ${TOTALS.available}. ${reasons.join(' ')}`
}
