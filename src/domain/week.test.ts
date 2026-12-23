import { describe, expect, it } from 'vitest'
import { runScenario } from './scenario.ts'
import { toClock } from './time.ts'
import { nearestOpenStart, openMinutes, sweepDay, sweepWeek } from './week.ts'

describe('sweepDay', () => {
  it.each([1, 30, 31, 200, 721, 1440])('matches scoring every start minute for a %i-minute run', (minutes) => {
    for (const day of [0, 4, 5, 6]) {
      const bands = sweepDay(day, minutes, false)
      expect(bands[0]?.from).toBe(0)
      expect(bands.at(-1)?.to).toBe(1440)
      for (const band of bands) {
        for (let start = band.from; start < band.to; start++) {
          const { evidence, score } = runScenario({ day, start: toClock(start), minutes, early5k: false })
          if (score.net !== band.net || evidence.work > 0 !== band.work || evidence.night > 0 !== band.night)
            throw new Error(`Day ${day}, minute ${start}, length ${minutes}`)
        }
      }
    }
  })

  it('puts the weekday cliff between 8:30 and 8:31 AM for a 30-minute run', () => {
    const morning = sweepDay(0, 30, false).find((band) => band.from === 300)
    expect(morning).toEqual({ from: 300, to: 511, work: false, night: false, net: 545 })
  })

  it('takes the early 5K penalty off every band without moving one', () => {
    const plain = sweepDay(2, 30, false)
    const early = sweepDay(2, 30, true)
    expect(early).toEqual(plain.map((band) => ({ ...band, net: band.net - 80 })))
  })
})

describe('openMinutes', () => {
  it('adds up the whole week', () => {
    // Weekdays: 5:00 to 8:30 AM and 5:00 to 10:30 PM. Weekends: 5:00 AM to 10:30 PM. Both ends count.
    expect(openMinutes(sweepWeek(30, false))).toBe(5 * (211 + 331) + 2 * 1051)
  })
})

describe('nearestOpenStart', () => {
  const at = (day: number, start: string, minutes: number) => nearestOpenStart({ day, start, minutes, early5k: false })

  it('finds the closest fix', () => {
    expect(at(0, '08:45', 30)).toEqual({ start: '08:30', shift: -15 })
    expect(at(1, '15:30', 30)).toEqual({ start: '17:00', shift: 90 })
    expect(at(2, '23:30', 20)).toEqual({ start: '22:40', shift: -50 })
  })

  it('stays put when the run already fits', () => {
    expect(at(5, '08:45', 30)).toEqual({ start: '08:45', shift: 0 })
  })

  it('says so when nothing fits that day', () => {
    expect(at(0, '08:45', 900)).toBeNull()
  })
})
