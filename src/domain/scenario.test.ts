import { describe, expect, it } from 'vitest'
import { PRESETS, readInput, STARTING_EXAMPLE, toInput } from './scenario.ts'

describe('scenario input', () => {
  it('leaves the test-only expected scores out of the app', () => {
    for (const preset of PRESETS) expect(preset).not.toHaveProperty('expected')
  })

  it('reads the starting example', () => {
    expect(readInput(toInput(STARTING_EXAMPLE)).example).toEqual({ day: 0, start: '08:45', minutes: 30, early5k: false })
  })

  it.each(['', '0', '1441', '-5', '30.5', '1e2', 'abc', ' 30'])('refuses a length of "%s"', (minutes) => {
    const { example, errors } = readInput({ ...toInput(STARTING_EXAMPLE), minutes })
    expect(example).toBeNull()
    expect(errors.minutes).toBeTruthy()
    expect(errors.start).toBeNull()
  })

  it.each(['', '24:00', '9:00', '08:60', '08:45:00'])('refuses a start of "%s"', (start) => {
    const { example, errors } = readInput({ ...toInput(STARTING_EXAMPLE), start })
    expect(example).toBeNull()
    expect(errors.start).toBeTruthy()
  })
})
