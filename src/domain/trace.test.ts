import { describe, expect, it } from 'vitest'
import { PROMPT, RULES } from './rubric.ts'
import { splitAround, traceFor, tracePrompt } from './trace.ts'

describe('trace', () => {
  it.each(RULES.map((rule) => [rule.id, rule] as const))('rule %s quotes the request and its own wording exactly', (id, rule) => {
    const trace = traceFor(id)
    expect(PROMPT).toContain(trace.quote)
    expect(rule.rule).toContain(trace.test)
  })

  it('explains every judgment and only judgments', () => {
    for (const rule of RULES) expect(Boolean(traceFor(rule.id).beyond), rule.id).toBe(rule.basis === 'Judgment')
  })

  it('rebuilds the request word for word', () => {
    const parts = tracePrompt()
    expect(parts.map((part) => part.text).join('')).toBe(PROMPT)
    expect(parts.flatMap((part) => part.rules).sort()).toEqual(RULES.map((rule) => rule.id))
  })

  it('splits around a phrase and survives a miss', () => {
    expect(splitAround('ends by 9 AM', 'by')).toEqual(['ends ', 'by', ' 9 AM'])
    expect(splitAround('ends by 9 AM', 'noon')).toEqual(['ends by 9 AM', '', ''])
  })
})
