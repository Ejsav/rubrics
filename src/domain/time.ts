/** Monday is 0 and Sunday is 6. Names and clock formats live with each language in src/i18n. */
export const DAYS = [0, 1, 2, 3, 4, 5, 6] as const
export const MONDAY = 0
export const SATURDAY = 5
export const DAY_MINUTES = 1440

const wrap = (value: number, size: number) => ((value % size) + size) % size

/** Wraps in both directions: 7 is Monday again and -1 is Sunday. */
export const weekday = (day: number) => wrap(day, DAYS.length)

export const isWeekday = (day: number) => weekday(day) < 5

/** "08:45" to 525. Callers validate the text first. */
export function toMinutes(clock: string): number {
  const [hours = NaN, minutes = NaN] = clock.split(':').map(Number)
  return hours * 60 + minutes
}

export type ClockParts = {
  /** 0 to 23 */
  hour: number
  /** 1 to 12 */
  hour12: number
  /** "00" to "59" */
  minutes: string
  morning: boolean
}

/** What a clock shows at this minute, wrapping past midnight. */
export function clockParts(minute: number): ClockParts {
  const wrapped = wrap(minute, DAY_MINUTES)
  const hour = Math.floor(wrapped / 60)
  return { hour, hour12: hour % 12 || 12, minutes: String(wrapped % 60).padStart(2, '0'), morning: hour < 12 }
}

/** 525 to "08:45", wrapping past midnight. */
export function toClock(minute: number): string {
  const { hour, minutes } = clockParts(minute)
  return `${String(hour).padStart(2, '0')}:${minutes}`
}
