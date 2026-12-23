import { describe, expect, it } from 'vitest'
import { clockParts, isWeekday, toClock, toMinutes, weekday } from './time.ts'

describe('time', () => {
  it('splits a minute into clock parts at the awkward points', () => {
    expect([0, 540, 720, 1020, 1439, 1440].map(clockParts)).toEqual([
      { hour: 0, hour12: 12, minutes: '00', morning: true },
      { hour: 9, hour12: 9, minutes: '00', morning: true },
      { hour: 12, hour12: 12, minutes: '00', morning: false },
      { hour: 17, hour12: 5, minutes: '00', morning: false },
      { hour: 23, hour12: 11, minutes: '59', morning: false },
      { hour: 0, hour12: 12, minutes: '00', morning: true },
    ])
  })

  it('round-trips clock text', () => {
    for (let minute = 0; minute < 1440; minute++) expect(toMinutes(toClock(minute))).toBe(minute)
  })

  it('wraps weekdays both ways', () => {
    expect([-1, 0, 6, 7].map(weekday)).toEqual([6, 0, 6, 0])
    expect([4, 5, 6, 7].map(isWeekday)).toEqual([true, false, false, true])
  })
})
