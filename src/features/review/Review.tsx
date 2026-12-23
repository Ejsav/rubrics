import { type KeyboardEvent, useCallback, useEffect, useReducer, useState } from 'react'
import { RULES, ruleById, formatScore, TOTALS } from '../../domain/rubric.ts'
import { canRedo, canUndo, current } from '../../state/history.ts'
import {
  choicesFor,
  entryFor,
  hasEdits,
  reduceWorkspace,
  scoreEntries,
  type Slot,
  SLOTS,
  startWorkspace,
  type WorkspaceAction,
} from '../../state/reviews.ts'
import { useAnnounce } from '../../ui/announcer.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import { Agreement } from './Agreement.tsx'
import { HistoryLog } from './HistoryLog.tsx'
import styles from './Review.module.css'
import { ReviewRow } from './ReviewRow.tsx'
import { Summary } from './Summary.tsx'

export function Review() {
  const [{ slot, history }, dispatch] = useReducer(reduceWorkspace, undefined, startWorkspace)
  const [savedKey, setSavedKey] = useState(0)
  const announce = useAnnounce()

  const step = current(history)
  const reviews = step.state
  const entries = reviews[slot]
  const score = scoreEntries(entries)
  const unsaved = step.key !== savedKey && SLOTS.some((name) => hasEdits(reviews[name]))

  const act = useCallback((action: WorkspaceAction) => dispatch(action), [])

  // Say what changed, but not on every keystroke of a note.
  const { net, reviewed, total, complete } = score
  useEffect(() => {
    if (step.action && step.action.type !== 'note')
      announce(`Review ${slot}: ${formatScore(net)} points${complete ? '' : ' so far'}, ${reviewed} of ${total} reviewed.`)
  }, [announce, step.action, slot, net, reviewed, total, complete])

  // Reviews live only in this tab, so a stray reload should ask first.
  useEffect(() => {
    if (!unsaved) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [unsaved])

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    const target = event.target as HTMLElement
    // Notes keep the browser's own editing keys.
    if (target.matches('textarea') || target.closest('dialog') || event.altKey) return

    if (event.ctrlKey || event.metaKey) {
      const key = event.key.toLowerCase()
      const back = key === 'z' && !event.shiftKey
      const forward = key === 'y' || (key === 'z' && event.shiftKey)
      if (back ? !canUndo(history) : !forward || !canRedo(history)) return
      event.preventDefault()
      act({ type: 'travel', cursor: history.cursor + (back ? -1 : 1) })
      return
    }

    const row = target.closest<HTMLElement>('[data-rule]')
    const id = row?.dataset.rule
    if (!row || !id) return
    const [first, second, none] = choicesFor(ruleById(id))
    const status = { 1: first, 2: second, 0: none }[event.key]
    if (status) {
      event.preventDefault()
      act({ type: 'decide', slot, id, status })
      return
    }
    const key = event.key.toLowerCase()
    if (key === 'e') row.querySelector('textarea')?.focus()
    else if (key === 'j' || key === 'k')
      (key === 'j' ? row.nextElementSibling : row.previousElementSibling)?.querySelector<HTMLInputElement>('input:checked')?.focus()
    else return
    event.preventDefault()
  }

  return (
    <section id="review" className={`no-print ${styles.review}`} aria-labelledby="review-title">
      {/* Shortcuts are extra. Every row already works with its own radio buttons and text field. */}
      {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions */}
      <div className="wrap" onKeyDown={onKeyDown}>
        <header className={styles.intro}>
          <p className="eyebrow">Reviewer workspace</p>
          <h2 id="review-title">Review a plan by hand</h2>
          <p>
            Open any 5K plan next to this page and decide each rule yourself. Nothing here is graded automatically, and your
            notes stay in this tab unless you download them.
          </p>
        </header>

        <div className={styles.workspace}>
          <div className={styles.sheet}>
            <div className={styles.bar}>
              <Segmented
                legend="Review slot"
                className={styles.slots}
                options={SLOTS.map((name) => ({
                  value: name,
                  label: (
                    <>
                      Review {name}{' '}
                      <span className="figures">
                        {scoreEntries(reviews[name]).reviewed}/{TOTALS.rules}
                      </span>
                    </>
                  ),
                }))}
                value={slot}
                onChange={(next: Slot) => act({ type: 'switch', slot: next })}
              />
              <p className={styles.keys}>
                In a row, <kbd>1</kbd> and <kbd>2</kbd> decide, <kbd>0</kbd> clears, <kbd>E</kbd> opens evidence, <kbd>J</kbd> and{' '}
                <kbd>K</kbd> move.
              </p>
            </div>
            <ol className={styles.rows} aria-label={`Review ${slot}`}>
              {RULES.map((rule) => (
                <ReviewRow key={rule.id} rule={rule} slot={slot} entry={entryFor(entries, rule.id)} dispatch={act} />
              ))}
            </ol>
            <a href="#summary" className={`dark ${styles.dock}`}>
              <span>
                Review {slot}, {complete ? 'complete' : 'provisional'}
              </span>
              <span className="figures">
                <b>{formatScore(net)}</b> of {score.available}
              </span>
              <span className="figures">
                {reviewed}/{total}
              </span>
            </a>
          </div>

          <div className={styles.side}>
            <Summary
              slot={slot}
              entries={entries}
              onReset={() => act({ type: 'reset', slot })}
              onLoad={(loaded) => act({ type: 'load', slot, entries: loaded })}
              onSaved={() => setSavedKey(step.key)}
            />
            <HistoryLog history={history} onTravel={(cursor) => act({ type: 'travel', cursor })} />
          </div>
        </div>

        <Agreement reviews={reviews} />
      </div>
    </section>
  )
}
