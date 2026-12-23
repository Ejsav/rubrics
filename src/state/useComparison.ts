import { type Dispatch, useCallback, useEffect, useReducer } from 'react'
import { ruleAnchor } from '../ui/RuleLink.tsx'
import {
  type Comparison,
  type ComparisonAction,
  reduceComparison,
  ruleFromHash,
  START_COMPARISON,
} from './comparison.ts'

/** Comparison state that also answers to #rule-09 links, whether clicked, typed or reached with Back. */
export function useComparison(): [Comparison, Dispatch<ComparisonAction>, (id: string) => void] {
  const [comparison, dispatch] = useReducer(reduceComparison, START_COMPARISON)

  useEffect(() => {
    const follow = () => {
      const id = ruleFromHash(window.location.hash)
      if (id) dispatch({ type: 'reveal', id })
    }
    follow()
    window.addEventListener('hashchange', follow)
    return () => window.removeEventListener('hashchange', follow)
  }, [])

  const reveal = useCallback((id: string) => {
    window.history.pushState(null, '', `#${ruleAnchor(id)}`)
    dispatch({ type: 'reveal', id })
  }, [])

  return [comparison, dispatch, reveal]
}
