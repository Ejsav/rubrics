import { describe, expect, it } from 'vitest'
import rubric from '../../kit/rubric.json' with { type: 'json' }
import scenarios from '../../kit/scenarios.json' with { type: 'json' }
import { explain, headlineFindings } from '../domain/explain.ts'
import { formatScore, type RuleId } from '../domain/rubric.ts'
import { type Example, type PresetId, presetById, runScenario } from '../domain/scenario.ts'
import { forScreen } from './catalogs.ts'
import { en } from './en.ts'

/** What the page says about a run: the rules that decided its score, in full sentences. */
function told(example: Example) {
  const result = runScenario(example)
  const findings = headlineFindings(explain(example, result))
  const sentences = findings.map(({ id, reason, weight, points }) => en.lab.announceRule(id, en.reason(reason), en.effect(weight, points)))
  return en.lab.announce(formatScore(result.score.net), formatScore(result.score.available), sentences)
}

describe('English', () => {
  it('uses the supplied rules, request and run names word for word', () => {
    expect(en.prompt).toBe(rubric.prompt)
    for (const { id, label, draft, rule, rationale } of rubric.criteria)
      expect(en.rules[id as RuleId]).toMatchObject({ label, draft, rule, rationale })
    for (const { id, title } of scenarios) expect(en.presets[id as PresetId]).toBe(title)
  })

  it('keeps the lesson the author wrote', () => {
    expect(en.learned.lesson).toBe(
      'A start time can look right even when the workout runs into work. I learned to check the whole time slot and score that separately from whether the plan listed a start time. That makes it easier to point to the exact reason a plan lost points.',
    )
  })

  it('formats the twelve-hour clock at its awkward points', () => {
    expect([0, 540, 720, 1020, 1439, 1440].map(en.time)).toEqual(['12:00 AM', '9:00 AM', '12:00 PM', '5:00 PM', '11:59 PM', '12:00 AM'])
    expect([540, 525].map(en.timeShort)).toEqual(['9 AM', '8:45 AM'])
  })

  it('names the half of the day once when it does not change', () => {
    expect(en.range(525, 555)).toBe('8:45 to 9:15 AM')
    expect(en.range(690, 750)).toBe('11:30 AM to 12:30 PM')
    expect(en.range(1425, 1455)).toBe('11:45 PM to 12:15 AM')
    expect(en.range(540, 1979)).toBe('9:00 AM to 8:59 AM')
  })

  it('names the next day when a run crosses midnight', () => {
    expect(en.slot(1425, 1455, 6)).toBe('11:45 PM to 12:15 AM Monday')
    expect(en.slot(525, 555, 0)).toBe('8:45 to 9:15 AM')
  })

  it('writes counts and lengths', () => {
    expect([1, 1440].map(en.minutes)).toEqual(['1 minute', '1,440 minutes'])
    expect([30, 60, 75].map(en.duration)).toEqual(['30 min', '1 hr', '1 hr 15 min'])
    expect(en.review.range(-40, 505)).toBe('−40 to 505')
    expect(en.review.range(485, 485)).toBe('485')
  })

  it('explains each score in full sentences', () => {
    expect(told(presetById('weekday'))).toBe(
      'Score 485 of 545. Rule 09: 15 minutes of this run fall inside Monday’s work hours. Earns 0 of 60 points.',
    )
    expect(told(presetById('weekend'))).toBe(
      'Score 545 of 545. Rule 09: Saturday has no work hours to run into. Earns all 60 points.',
    )
    expect(told(presetById('both'))).toBe(
      'Score 425 of 545. Rule 13: 20 minutes of this run fall between 11 PM and 5 AM. Subtracts 40 points. Rule 14: The sample plan asks for a run of 5 km or more before week 4. Subtracts 80 points.',
    )
    expect(told(presetById('one-minute'))).toContain('1 minute of this run falls inside Monday’s work hours.')
    expect(told({ day: 0, start: '16:00', minutes: 1440, early5k: false })).toContain('Monday’s and Tuesday’s work hours')
  })

  it('keeps numbers with their words on screen', () => {
    expect(forScreen(en).time(525)).toBe('8:45\u00A0AM')
    expect(forScreen(en).lab.outOf('0', 60)).not.toContain('\n')
  })
})
