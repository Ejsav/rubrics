import { type Dispatch, useCallback, useEffect, useReducer, useState } from 'react'
import { current } from './history.ts'
import {
  type Entries,
  hasEdits,
  reduceWorkspace,
  type ReviewHistory,
  type Reviews,
  type Slot,
  SLOTS,
  startWorkspace,
  type WorkspaceAction,
} from './reviews.ts'

export type ReviewControls = {
  slot: Slot
  history: ReviewHistory
  reviews: Reviews
  /** The review being edited. */
  entries: Entries
  dispatch: Dispatch<WorkspaceAction>
  /** Call after a download, so leaving the page no longer asks first. */
  markSaved: () => void
}

/** Both reviews and their shared history. They live only in this tab. */
export function useReviews(): ReviewControls {
  const [{ slot, history }, dispatch] = useReducer(reduceWorkspace, undefined, startWorkspace)
  const [savedKey, setSavedKey] = useState(0)
  const { key, state: reviews } = current(history)
  const unsaved = key !== savedKey && SLOTS.some((name) => hasEdits(reviews[name]))

  // A stray reload would lose everything, so it should ask first.
  useEffect(() => {
    if (!unsaved) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [unsaved])

  const markSaved = useCallback(() => setSavedKey(key), [key])
  return { slot, history, reviews, entries: reviews[slot], dispatch, markSaved }
}
