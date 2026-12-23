import { type Example, isClock, parseMinutes, sameExample, STARTING_EXAMPLE } from '../domain/scenario.ts'

const KEYS = ['day', 'start', 'min', 'early5k'] as const

export type LinkResult = { kind: 'none' } | { kind: 'invalid' } | { kind: 'scenario'; example: Example }

/** Takes an Example and nothing else, so review notes have no path into a URL. */
export function encodeScenario({ day, start, minutes, early5k }: Example): URLSearchParams {
  return new URLSearchParams({
    day: String(day),
    start: start.replace(':', ''),
    min: String(minutes),
    early5k: early5k ? '1' : '0',
  })
}

/** All four settings must be present and valid. A half-readable link is refused rather than guessed at. */
export function decodeScenario(search: string): LinkResult {
  const params = new URLSearchParams(search)
  if (!KEYS.some((key) => params.has(key))) return { kind: 'none' }
  if (KEYS.some((key) => params.getAll(key).length !== 1)) return { kind: 'invalid' }

  const day = params.get('day') ?? ''
  const start = (params.get('start') ?? '').replace(/^(\d{2})(\d{2})$/, '$1:$2')
  const minutes = parseMinutes(params.get('min') ?? '')
  const early5k = params.get('early5k') ?? ''
  if (!/^[0-6]$/.test(day) || !isClock(start) || minutes === null || !/^[01]$/.test(early5k)) return { kind: 'invalid' }
  return { kind: 'scenario', example: { day: Number(day), start, minutes, early5k: early5k === '1' } }
}

/** The link to copy: page address plus settings, without a hash or unrelated parameters. */
export function shareUrl(example: Example, page: { origin: string; pathname: string }): string {
  return `${page.origin}${page.pathname}?${encodeScenario(example).toString()}`
}

/** Address-bar version. Keeps other parameters and stays clean for the starting example. */
export function searchFor(example: Example | null, search: string): string {
  const params = new URLSearchParams(search)
  for (const key of KEYS) params.delete(key)
  if (example && !sameExample(example, STARTING_EXAMPLE)) {
    for (const [key, value] of encodeScenario(example)) params.set(key, value)
  }
  const query = params.toString()
  return query ? `?${query}` : ''
}
