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

export type ScenarioControls = {
  input: ScenarioInput
  errors: InputErrors
  /** Null while an input is invalid. There is no stale score to fall back on. */
  outcome: Outcome | null
  isStart: boolean
  /** True when the page was opened from a link it could not read. */
  badLink: boolean
  change: (part: Partial<ScenarioInput>) => void
  load: (example: Example) => void
  restore: () => void
}

function openingState(): { input: ScenarioInput; badLink: boolean } {
  const link = typeof window === 'undefined' ? null : decodeScenario(window.location.search)
  return {
    input: toInput(link?.kind === 'scenario' ? link.example : STARTING_EXAMPLE),
    badLink: link?.kind === 'invalid',
  }
}

export function useScenario(): ScenarioControls {
  const [{ input, badLink }, setState] = useState(openingState)

  const change = useCallback((part: Partial<ScenarioInput>) => {
    setState((state) => ({ input: { ...state.input, ...part }, badLink: false }))
  }, [])
  const load = useCallback((example: Example) => setState({ input: toInput(example), badLink: false }), [])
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
    errors,
    outcome,
    isStart: example !== null && sameExample(example, STARTING_EXAMPLE),
    badLink,
    change,
    load,
    restore,
  }
}
