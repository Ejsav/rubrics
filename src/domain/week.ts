import type { Example } from '../../kit/scoring.ts'
import { runScenario } from './scenario.ts'
import { DAY_MINUTES, DAYS, toClock, toMinutes } from './time.ts'
import { zonesFor } from './timeline.ts'

/** A run of consecutive start minutes that all land on the same result. `to` is exclusive. */
export type StartBand = { from: number; to: number; work: boolean; night: boolean; net: number }

/**
 * Scores every possible start minute in a day without scoring each one.
 *
 * A result can only change where a session begins to touch a protected window
 * (window start minus length, plus one minute) or stops touching it (window
 * end). Scoring those few minutes gives the same answer as all 1,440, which
 * week.test.ts confirms by brute force.
 */
export function sweepDay(day: number, minutes: number, early5k: boolean): StartBand[] {
  const edges = new Set([0])
  for (const zone of zonesFor(day)) {
    for (const edge of [zone.from - minutes + 1, zone.to]) {
      if (edge > 0 && edge < DAY_MINUTES) edges.add(edge)
    }
  }
  const starts = [...edges].sort((a, b) => a - b)
  const bands: StartBand[] = []
  starts.forEach((from, i) => {
    const to = starts[i + 1] ?? DAY_MINUTES
    const { evidence, score } = runScenario({ day, start: toClock(from), minutes, early5k })
    const work = evidence.work > 0
    const night = evidence.night > 0
    const last = bands.at(-1)
    if (last?.work === work && last.night === night) last.to = to
    else bands.push({ from, to, work, night, net: score.net })
  })
  return bands
}

export const sweepWeek = (minutes: number, early5k: boolean): StartBand[][] =>
  DAYS.map((_, day) => sweepDay(day, minutes, early5k))

export const isOpen = (band: StartBand) => !band.work && !band.night

export const openMinutes = (week: readonly StartBand[][]) =>
  week.flat().reduce((sum, band) => (isOpen(band) ? sum + band.to - band.from : sum), 0)

/** The closest start on the same day that avoids work and overnight hours. */
export function nearestOpenStart({ day, start, minutes, early5k }: Example): { start: string; shift: number } | null {
  const now = toMinutes(start)
  let best: number | null = null
  for (const band of sweepDay(day, minutes, early5k)) {
    if (!isOpen(band)) continue
    const candidate = Math.min(Math.max(now, band.from), band.to - 1)
    if (best === null || Math.abs(candidate - now) < Math.abs(best - now)) best = candidate
  }
  return best === null ? null : { start: toClock(best), shift: best - now }
}
