export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const
export const DAY_MINUTES = 1440

/** Wraps in both directions: 7 is Monday again and -1 is Sunday. */
export function dayName(day: number): string {
  return DAYS[((day % 7) + 7) % 7] ?? DAYS[0]
}

export const isWeekday = (day: number) => ((day % 7) + 7) % 7 < 5

/** "08:45" to 525. Callers validate the text first. */
export function toMinutes(clock: string): number {
  const [hours = NaN, minutes = NaN] = clock.split(':').map(Number)
  return hours * 60 + minutes
}

/** 525 to "08:45", wrapping past midnight. */
export function toClock(minute: number): string {
  const wrapped = ((minute % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES
  return `${String(Math.floor(wrapped / 60)).padStart(2, '0')}:${String(wrapped % 60).padStart(2, '0')}`
}

function parts(minute: number) {
  const wrapped = ((minute % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES
  const hour = Math.floor(wrapped / 60)
  return {
    hour: String(hour % 12 || 12),
    minutes: String(wrapped % 60).padStart(2, '0'),
    half: hour < 12 ? 'AM' : 'PM',
  }
}

/** 8:45 AM */
export function formatTime(minute: number): string {
  const { hour, minutes, half } = parts(minute)
  return `${hour}:${minutes} ${half}`
}

/** 9 AM on the hour, 8:45 AM otherwise. */
export function formatTimeShort(minute: number): string {
  const { hour, minutes, half } = parts(minute)
  return minutes === '00' ? `${hour} ${half}` : `${hour}:${minutes} ${half}`
}

/** "8:45 to 9:15 AM", or "11:45 PM to 12:15 AM" when the half of the day changes. */
export function formatRange(from: number, until: number): string {
  const a = parts(from)
  const b = parts(until)
  const start = a.half === b.half && until - from < DAY_MINUTES / 2 ? `${a.hour}:${a.minutes}` : formatTime(from)
  return `${start} to ${formatTime(until)}`
}

export const plural = (count: number, noun: string) =>
  `${count.toLocaleString('en-US')} ${noun}${count === 1 ? '' : 's'}`

/** 30 min, 2 hr, 2 hr 15 min */
export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (!hours) return `${rest} min`
  return rest ? `${hours} hr ${rest} min` : `${hours} hr`
}
