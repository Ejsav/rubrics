import { useCallback, useEffect, useMemo, useState } from 'react'
import { explain, type Finding } from '../domain/explain.ts'
import {
  type Example,
  type InputErrors,
  readInput,
  runScenario,
  sameExample,
  type ScenarioInput,
  type ScenarioResult,
  STARTING_EXAMPLE,
  toInput,
} from '../domain/scenario.ts'
import { decodeScenario, searchFor } from './shareLink.ts'

export type Outcome = { example: Example; result: ScenarioResult; findings: Finding[] }

/** Picking a different run replays the whole story. Nudging it by a minute only needs the ending. */
export type Pace = 'full' | 'quick'

export type ScenarioControls = {
  input: ScenarioInput
  /** Counts changes, so each one can restart the animation that explains it. */
  beat: { count: number; pace: Pace }
  errors: InputErrors
  /** Null while an input is invalid. There is no stale score to fall back on. */
  outcome: Outcome | null
  isStart: boolean
  /** True when the page was opened from a link it could not read. */
  badLink: boolean
  change: (part: Partial<ScenarioInput>, pace?: Pace) => void
  load: (example: Example) => void
  restore: () => void
}

function openingState(): Pick<ScenarioControls, 'input' | 'badLink' | 'beat'> {
  const link = typeof window === 'undefined' ? null : decodeScenario(window.location.search)
  return {
    input: toInput(link?.kind === 'scenario' ? link.example : STARTING_EXAMPLE),
    badLink: link?.kind === 'invalid',
    beat: { count: 0, pace: 'full' },
  }
}

export function useScenario(): ScenarioControls {
  const [{ input, badLink, beat }, setState] = useState(openingState)

  const change = useCallback((part: Partial<ScenarioInput>, pace: Pace = 'quick') => {
    setState(({ input: before, beat: { count } }) => ({
      input: { ...before, ...part },
      badLink: false,
      beat: { count: count + 1, pace },
    }))
  }, [])
  const load = useCallback((example: Example) => change(toInput(example), 'full'), [change])
  const restore = useCallback(() => load(STARTING_EXAMPLE), [load])

  const { example, errors } = useMemo(() => readInput(input), [input])
  const outcome = useMemo(() => {
    if (!example) return null
    const result = runScenario(example)
    return { example, result, findings: explain(example, result) }
  }, [example])

  // Keep the address bar in step with the demo so a reload or a manual copy
  // matches the screen. Browsers rate-limit this call, so wait for a pause.
  useEffect(() => {
    const timer = setTimeout(() => {
      const { pathname, search, hash } = window.location
      const next = searchFor(example, search)
      if (next !== search) window.history.replaceState(window.history.state, '', `${pathname}${next}${hash}`)
    }, 300)
    return () => clearTimeout(timer)
  }, [example])

  return {
    input,
    beat,
    errors,
    outcome,
    isStart: example !== null && sameExample(example, STARTING_EXAMPLE),
    badLink,
    change,
    load,
    restore,
  }
}
