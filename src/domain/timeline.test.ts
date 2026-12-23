import { describe, expect, it } from 'vitest'
import { overlaps } from '../../kit/scoring.ts'
import { toClock } from './time.ts'
import { conflictsFor, minutesIn, place, ticksFor, viewFor } from './timeline.ts'

const LENGTHS = [1, 20, 30, 31, 90, 361, 720, 1439, 1440]

describe('timeline geometry', () => {
  it('draws exactly the minutes the scoring engine counts', () => {
    for (let day = 0; day < 7; day++) {
      for (let start = 0; start < 1440; start += 7) {
        for (const minutes of LENGTHS) {
          const drawn = conflictsFor(day, { from: start, to: start + minutes })
          const scored = overlaps(day, toClock(start), minutes)
          expect([minutesIn(drawn, 'work'), minutesIn(drawn, 'night')]).toEqual([scored.work, scored.night])
        }
      }
    }
  })

  it('zooms in far enough to make a 15-minute conflict obvious', () => {
    const view = viewFor({ from: 525, to: 555 })
    expect(view).toEqual({ from: 480, to: 600 })
    expect(15 / (view.to - view.from)).toBeGreaterThan(0.1)
  })

  it('always leaves room on both sides of the session', () => {
    for (let start = 0; start < 1440; start += 5) {
      for (const minutes of LENGTHS) {
        const view = viewFor({ from: start, to: start + minutes })
        expect(place(start, view)).toBeGreaterThan(10)
        expect(place(start + minutes, view)).toBeLessThan(90)
      }
    }
  })

  it('keeps the axis still while a run is nudged across 9 AM', () => {
    expect(viewFor({ from: 510, to: 541 })).toEqual(viewFor({ from: 510, to: 540 }))
  })

  it('never crowds or starves the axis', () => {
    for (const minutes of LENGTHS) {
      const labels = ticksFor(viewFor({ from: 525, to: 525 + minutes })).filter((tick) => tick.room !== null)
      expect(labels.length).toBeGreaterThanOrEqual(3)
      expect(labels.length).toBeLessThanOrEqual(8)
    }
  })

  it('leaves labels of any width far enough apart', () => {
    for (const minutes of LENGTHS)
      for (const from of [0, 85, 525, 1355])
        for (const needed of [15, 25, 40]) {
          const view = viewFor({ from, to: from + minutes })
          const shown = ticksFor(view).filter(({ room }) => room !== null && room >= needed)
          expect(shown.length).toBeGreaterThan(0)
          const places = shown.map(({ at }) => place(at, view))
          for (const [i, x] of places.slice(1).entries()) expect(x - (places[i] ?? 0)).toBeGreaterThanOrEqual(needed)
        }
  })
})
