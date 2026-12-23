import { describe, expect, it } from 'vitest'
import { PRESETS, STARTING_EXAMPLE, toExample } from '../domain/scenario.ts'
import { decodeScenario, encodeScenario, searchFor, shareUrl } from './shareLink.ts'

describe('share links', () => {
  it('round-trips every preset', () => {
    for (const preset of PRESETS) {
      const example = toExample(preset)
      expect(decodeScenario(`?${encodeScenario(example).toString()}`)).toEqual({ kind: 'scenario', example })
    }
  })

  it('writes only the four demo settings', () => {
    const smuggled = { ...STARTING_EXAMPLE, note: 'private evidence' }
    const url = shareUrl(smuggled, { origin: 'https://example.com', pathname: '/lab/' })
    expect(url).toBe('https://example.com/lab/?day=0&start=0845&min=30&early5k=0')
  })

  it('ignores tracking parameters added by other sites', () => {
    expect(decodeScenario('?fbclid=abc')).toEqual({ kind: 'none' })
    expect(decodeScenario('?day=5&start=0845&min=30&early5k=0&utm_source=x').kind).toBe('scenario')
  })

  it.each([
    '?day=7&start=0845&min=30&early5k=0',
    '?day=0&start=2460&min=30&early5k=0',
    '?day=0&start=0845&min=0&early5k=0',
    '?day=0&start=0845&min=1441&early5k=0',
    '?day=0&start=0845&min=30&early5k=yes',
    '?day=0&start=0845&min=30',
    '?day=0&day=5&start=0845&min=30&early5k=0',
    '?day=<script>&start=0845&min=30&early5k=0',
  ])('refuses %s', (search) => {
    expect(decodeScenario(search)).toEqual({ kind: 'invalid' })
  })

  it('keeps the address bar clean for the starting example', () => {
    expect(searchFor(STARTING_EXAMPLE, '?day=5&start=0845&min=30&early5k=0&utm_source=x')).toBe('?utm_source=x')
    expect(searchFor(null, '?day=5')).toBe('')
  })
})
