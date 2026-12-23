import source from '../../kit/scenarios.json'
import { demo, type Example } from '../../kit/scoring.ts'
import { RULES } from './rubric.ts'

export type { Example }
export type Preset = Example & { id: string; title: string }

/** The file also carries expected scores for the tests. They are left behind here on purpose. */
export const PRESETS: readonly Preset[] = source.map(({ id, title, day, start, minutes, early5k }) => ({
  id,
  title,
  day,
  start,
  minutes,
  early5k,
}))

export function presetById(id: string): Preset {
  const preset = PRESETS.find((item) => item.id === id)
  if (!preset) throw new Error(`Unknown scenario ${id}`)
  return preset
}

export const toExample = ({ day, start, minutes, early5k }: Example): Example => ({ day, start, minutes, early5k })

export const STARTING_EXAMPLE = toExample(presetById('weekday'))

export const sameExample = (a: Example, b: Example) =>
  a.day === b.day && a.start === b.start && a.minutes === b.minutes && a.early5k === b.early5k

export const runScenario = (example: Example) => demo(RULES, example)
export type ScenarioResult = ReturnType<typeof runScenario>

/** Form state. Start and length stay as typed text so a half-finished edit is never scored. */
export type ScenarioInput = { day: number; start: string; minutes: string; early5k: boolean }
export type InputErrors = { start: string | null; minutes: string | null }

export const LENGTH_LIMITS = { min: 1, max: 1440 } as const

export const toInput = (example: Example): ScenarioInput => ({ ...toExample(example), minutes: String(example.minutes) })

export const isClock = (text: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(text)

export function parseMinutes(text: string): number | null {
  if (!/^\d{1,4}$/.test(text)) return null
  const minutes = Number(text)
  return minutes >= LENGTH_LIMITS.min && minutes <= LENGTH_LIMITS.max ? minutes : null
}

/** Turns form state into an example, or into messages that say how to fix it. */
export function readInput(input: ScenarioInput): { example: Example | null; errors: InputErrors } {
  const minutes = parseMinutes(input.minutes)
  const errors: InputErrors = {
    start: isClock(input.start) ? null : 'Enter a start time, such as 8:45 AM.',
    minutes:
      minutes === null ? `Enter whole minutes from ${LENGTH_LIMITS.min} to ${LENGTH_LIMITS.max.toLocaleString('en-US')}.` : null,
  }
  const example =
    minutes === null || errors.start ? null : { day: input.day, start: input.start, minutes, early5k: input.early5k }
  return { example, errors }
}
