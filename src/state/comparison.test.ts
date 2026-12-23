import { describe, expect, it } from 'vitest'
import { FILTERS, RULES } from '../domain/rubric.ts'
import { type Comparison, isShown, reduceComparison, ruleFromHash, START_COMPARISON, VIEWS } from './comparison.ts'

const shownIds = (state: Comparison) => RULES.filter((rule) => isShown(state, rule)).map((rule) => rule.id)

describe('comparison views', () => {
  it('starts side by side with every rule showing', () => {
    expect(START_COMPARISON.view).toBe('both')
    expect(shownIds(START_COMPARISON)).toHaveLength(14)
  })

  it('leaves added penalties out of the original, because they had no draft', () => {
    const original = reduceComparison(START_COMPARISON, { type: 'view', view: 'original' })
    expect(shownIds(original)).toHaveLength(12)
    expect(shownIds(reduceComparison(original, { type: 'filter', filter: 'penalty' }))).toEqual([])
  })

  it('keeps open rows open when a filter hides them', () => {
    const opened = reduceComparison(START_COMPARISON, { type: 'toggle', id: '01' })
    const filtered = reduceComparison(opened, { type: 'filter', filter: 'penalty' })
    expect(shownIds(filtered)).toEqual(['13', '14'])
    expect(reduceComparison(filtered, { type: 'filter', filter: 'all' }).open).toEqual(['01'])
  })

  it('toggles a row open and closed', () => {
    const opened = reduceComparison(START_COMPARISON, { type: 'toggle', id: '09' })
    expect(opened.open).toEqual(['09'])
    expect(reduceComparison(opened, { type: 'toggle', id: '09' }).open).toEqual([])
  })
})

describe('revealing a linked rule', () => {
  it('shows any rule from any combination of view and filter', () => {
    for (const { id: view } of VIEWS)
      for (const { id: filter } of FILTERS)
        for (const rule of RULES) {
          const state = reduceComparison({ ...START_COMPARISON, view, filter }, { type: 'reveal', id: rule.id })
          expect(shownIds(state)).toContain(rule.id)
          expect(state.open).toContain(rule.id)
          expect(state.target?.id).toBe(rule.id)
        }
  })

  it('keeps the current view and filter when they already show the rule', () => {
    const state: Comparison = { ...START_COMPARISON, view: 'revised', filter: 'prompt' }
    expect(reduceComparison(state, { type: 'reveal', id: '09' })).toMatchObject({ view: 'revised', filter: 'prompt' })
  })

  it('asks again when the same rule is linked twice', () => {
    const once = reduceComparison(START_COMPARISON, { type: 'reveal', id: '09' })
    const twice = reduceComparison(once, { type: 'reveal', id: '09' })
    expect(twice.open).toEqual(['09'])
    expect(twice.target).not.toBe(once.target)
  })
})

describe('ruleFromHash', () => {
  it('accepts real rules and nothing else', () => {
    expect(ruleFromHash('#rule-09')).toBe('09')
    for (const hash of ['', '#compare', '#rule-9', '#rule-15', '#rule-00', '#rule-09x', '#RULE-09'])
      expect(ruleFromHash(hash)).toBeNull()
  })
})
