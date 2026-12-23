import { describe, expect, it } from 'vitest'
import type { RuleId } from './rubric.ts'
import { splitAround, tracePrompt } from './trace.ts'

const REQUEST = 'Run in a park, on Mondays, please.'
/** Rules 01 and 02 share a phrase. All others point at the last word. */
const quoteOf = (id: RuleId) => (id === '01' || id === '02' ? 'in a park' : 'please')

describe('trace', () => {
  it('rebuilds the request word for word, with rules on the phrases they check', () => {
    const parts = tracePrompt(REQUEST, quoteOf)
    expect(parts.map(({ text }) => text)).toEqual(['Run ', 'in a park', ', on Mondays, ', 'please', '.'])
    expect(parts[1]?.rules).toEqual(['01', '02'])
    expect(parts.flatMap(({ rules }) => rules)).toHaveLength(14)
  })

  it('refuses a quote the request does not contain', () => {
    expect(() => tracePrompt(REQUEST, () => 'in a gym')).toThrow('missing')
  })

  it('splits around a phrase and survives a miss', () => {
    expect(splitAround('ends by 9 AM', 'by')).toEqual(['ends ', 'by', ' 9 AM'])
    expect(splitAround('ends by 9 AM', 'noon')).toEqual(['ends by 9 AM', '', ''])
  })
})
