import { describe, expect, it } from 'vitest'
import { dayName, formatDuration, formatRange, formatTime, formatTimeShort, plural, toClock, toMinutes } from './time.ts'

describe('time', () => {
  it('formats the twelve-hour clock at its awkward points', () => {
    expect([0, 540, 720, 1020, 1439, 1440].map(formatTime)).toEqual([
      '12:00 AM',
      '9:00 AM',
      '12:00 PM',
      '5:00 PM',
      '11:59 PM',
      '12:00 AM',
    ])
    expect([540, 525].map(formatTimeShort)).toEqual(['9 AM', '8:45 AM'])
  })

  it('names the half of the day once when it does not change', () => {
    expect(formatRange(525, 555)).toBe('8:45 to 9:15 AM')
    expect(formatRange(690, 750)).toBe('11:30 AM to 12:30 PM')
    expect(formatRange(1425, 1455)).toBe('11:45 PM to 12:15 AM')
  })

  it('does not hide a session that lasts nearly a day', () => {
    expect(formatRange(540, 1979)).toBe('9:00 AM to 8:59 AM')
  })

  it('round-trips clock text', () => {
    for (let minute = 0; minute < 1440; minute++) expect(toMinutes(toClock(minute))).toBe(minute)
  })

  it('wraps weekdays both ways', () => {
    expect([dayName(-1), dayName(0), dayName(6), dayName(7)]).toEqual(['Sunday', 'Monday', 'Sunday', 'Monday'])
  })

  it('writes counts and lengths', () => {
    expect([plural(1, 'minute'), plural(1440, 'minute')]).toEqual(['1 minute', '1,440 minutes'])
    expect([30, 60, 75].map(formatDuration)).toEqual(['30 min', '1 hr', '1 hr 15 min'])
  })
})
