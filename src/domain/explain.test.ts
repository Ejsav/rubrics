import { describe, expect, it } from 'vitest'
import { explain, headlineFindings, LIVE_RULES } from './explain.ts'
import { type Example, presetById, type PresetId, PRESETS, runScenario } from './scenario.ts'

const run = (example: Example) => {
  const result = runScenario(example)
  const findings = explain(example, result)
  return { result, findings, headline: headlineFindings(findings) }
}
const headline = (id: PresetId) => run(presetById(id)).headline.map(({ id: rule, points, reason }) => [rule, points, reason])

describe('explain', () => {
  it('gives the opening example its reason', () => {
    expect(headline('weekday')).toEqual([['09', 0, { kind: 'work-overlap', minutes: 15, days: [0] }]])
    expect(headline('weekend')).toEqual([['09', 60, { kind: 'no-work-day', day: 5 }]])
  })

  it('separates a missed credit from a penalty', () => {
    expect(headline('both')).toEqual([
      ['13', -40, { kind: 'night-overlap', minutes: 20 }],
      ['14', -80, { kind: 'early-5k' }],
    ])
    expect(headline('combined').map(([id, points]) => [id, points])).toEqual([
      ['09', 0],
      ['14', -80],
    ])
  })

  it('calls out runs that only touch a boundary', () => {
    expect(run(presetById('boundary')).findings[0]?.reason.kind).toBe('ends-as-work-starts')
    expect(run(presetById('start-of-evening')).findings[0]?.reason.kind).toBe('starts-as-work-ends')
    expect(run(presetById('end-of-night')).findings[1]?.reason.kind).toBe('starts-as-night-ends')
    const late = run({ day: 2, start: '22:30', minutes: 30, early5k: false })
    expect(late.findings[1]?.reason.kind).toBe('ends-as-night-starts')
  })

  it('names the day that owns the work hours after midnight', () => {
    const sundayNight = run({ day: 6, start: '23:30', minutes: 600, early5k: false })
    expect(sundayNight.headline[0]?.reason).toEqual({ kind: 'work-overlap', minutes: 30, days: [0] })
    const allDay = run({ day: 0, start: '16:00', minutes: 1440, early5k: false })
    expect(allDay.headline[0]?.reason).toMatchObject({ kind: 'work-overlap', days: [0, 1] })
  })

  it('never blames a rule outside the three live ones', () => {
    for (const preset of PRESETS) expect(run(preset).findings.map(({ id }) => id)).toEqual(LIVE_RULES)
  })

  it('points add up to the score', () => {
    for (const preset of PRESETS) {
      const { result, findings } = run(preset)
      const lost = findings.reduce((sum, item) => sum + (item.weight > 0 ? item.weight - item.points : -item.points), 0)
      expect(result.score.available - lost).toBe(result.score.net)
    }
  })
})
