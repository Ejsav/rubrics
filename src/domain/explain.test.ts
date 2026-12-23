import { describe, expect, it } from 'vitest'
import { announce, describeSlot, explain, headlineFindings } from './explain.ts'
import { type Example, presetById, PRESETS, runScenario } from './scenario.ts'

const run = (example: Example) => {
  const result = runScenario(example)
  const findings = explain(example, result)
  return { result, findings, headline: headlineFindings(findings) }
}
const reasons = (id: string) => run(presetById(id)).headline.map((item) => `${item.id} ${item.reason} ${item.effect}`)

describe('explain', () => {
  it('gives the opening example its plain reason', () => {
    expect(reasons('weekday')).toEqual([
      '09 15 minutes of this run fall inside Monday’s work hours. Earns 0 of 60 points',
    ])
    expect(reasons('weekend')).toEqual(['09 Saturday has no work hours to run into. Earns all 60 points'])
  })

  it('separates a missed credit from a penalty', () => {
    expect(reasons('both')).toEqual([
      '13 20 minutes of this run fall between 11 PM and 5 AM. Subtracts 40 points',
      '14 The sample plan asks for a run of 5 km or more before week 4. Subtracts 80 points',
    ])
    expect(reasons('combined')).toHaveLength(2)
  })

  it('calls out runs that only touch a boundary', () => {
    expect(reasons('boundary')[0]).toContain('right as work starts')
    expect(reasons('start-of-evening')[0]).toContain('right as work ends')
    expect(run(presetById('end-of-night')).findings[1]?.reason).toContain('right as the overnight window closes')
    expect(run({ day: 2, start: '22:30', minutes: 30, early5k: false }).findings[1]?.reason).toContain('window opens')
  })

  it('uses a singular minute', () => {
    expect(reasons('one-minute')[0]).toContain('1 minute of this run falls inside Monday’s work hours.')
  })

  it('names the day that owns the work hours after midnight', () => {
    const { headline } = run({ day: 6, start: '23:30', minutes: 600, early5k: false })
    expect(headline[0]?.reason).toBe('30 minutes of this run fall inside Monday’s work hours.')
    expect(run({ day: 0, start: '16:00', minutes: 1440, early5k: false }).headline[0]?.reason).toContain(
      'Monday’s and Tuesday’s work hours',
    )
  })

  it('never blames a rule outside the three live ones', () => {
    for (const preset of PRESETS) {
      expect(run(preset).findings.map((item) => item.id)).toEqual(['09', '13', '14'])
    }
  })

  it('points add up to the score', () => {
    for (const preset of PRESETS) {
      const { result, findings } = run(preset)
      const lost = findings.reduce((sum, item) => sum + (item.weight > 0 ? item.weight - item.points : -item.points), 0)
      expect(result.score.available - lost).toBe(result.score.net)
    }
  })

  it('names the next day when a run crosses midnight', () => {
    expect(describeSlot(presetById('cross-midnight'))).toBe('11:45 PM to 12:15 AM Monday')
    expect(describeSlot(presetById('weekday'))).toBe('8:45 to 9:15 AM')
  })

  it('reads as one announcement', () => {
    const { result, findings } = run(presetById('weekday'))
    expect(announce(result, findings)).toBe(
      'Score 485 of 545. Rule 09: 15 minutes of this run fall inside Monday’s work hours. Earns 0 of 60 points.',
    )
  })
})
