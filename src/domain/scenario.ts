import source from '../../kit/scenarios.json' with { type: 'json' }
import { demo, type Example } from '../../kit/scoring.ts'
import { RULES } from './rubric.ts'

export type { Example }

/** Listed out so every language has to name every run. */
export const PRESET_IDS = [
  'weekday',
  'weekend',
  'overnight',
  'early',
  'both',
  'boundary',
  'one-minute',
  'start-of-evening',
  'end-of-night',
  'cross-midnight',
  'combined',
] as const
export type PresetId = (typeof PRESET_IDS)[number]
export type Preset = Example & { id: PresetId; /** The supplied English name. */ title: string }

export function presetById(id: PresetId): Preset {
  const preset = source.find((item) => item.id === id)
  if (!preset) throw new Error(`Unknown scenario ${id}`)
  // The file also carries an expected score for the tests. It is left behind here on purpose.
  const { title, day, start, minutes, early5k } = preset
  return { id, title, day, start, minutes, early5k }
}

export const PRESETS: readonly Preset[] = PRESET_IDS.map(presetById)

export const toExample = ({ day, start, minutes, early5k }: Example): Example => ({ day, start, minutes, early5k })

export const STARTING_EXAMPLE = toExample(presetById('weekday'))

export const sameExample = (a: Example, b: Example) =>
  a.day === b.day && a.start === b.start && a.minutes === b.minutes && a.early5k === b.early5k

export const runScenario = (example: Example) => demo(RULES, example)
export type ScenarioResult = ReturnType<typeof runScenario>

/** Form state. Start and length stay as typed text so a half-finished edit is never scored. */
export type ScenarioInput = { day: number; start: string; minutes: string; early5k: boolean }
/** True where the text cannot be used. Each language says how to fix it. */
export type InputErrors = { start: boolean; minutes: boolean }

export const LENGTH_LIMITS = { min: 1, max: 1440 } as const

export const toInput = (example: Example): ScenarioInput => ({ ...toExample(example), minutes: String(example.minutes) })

export const isClock = (text: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(text)

export function parseMinutes(text: string): number | null {
  if (!/^\d{1,4}$/.test(text)) return null
  const minutes = Number(text)
  return minutes >= LENGTH_LIMITS.min && minutes <= LENGTH_LIMITS.max ? minutes : null
}

/** Turns form state into an example, or says which part is unusable. */
export function readInput(input: ScenarioInput): { example: Example | null; errors: InputErrors } {
  const minutes = parseMinutes(input.minutes)
  const errors: InputErrors = { start: !isClock(input.start), minutes: minutes === null }
  const example =
    minutes === null || errors.start ? null : { day: input.day, start: input.start, minutes, early5k: input.early5k }
  return { example, errors }
}
