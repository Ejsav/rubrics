import { type KeyboardEvent, useEffect } from 'react'
import { formatScore, ruleById, RULES, TOTALS } from '../../domain/rubric.ts'
import { useText } from '../../i18n/language.tsx'
import { bold, rich } from '../../i18n/rich.tsx'
import { canRedo, canUndo, current } from '../../state/history.ts'
import { choicesFor, entryFor, scoreEntries, type Slot, SLOTS } from '../../state/reviews.ts'
import type { ReviewControls } from '../../state/useReviews.ts'
import { useAnnounce } from '../../ui/announcer.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import { StepHead } from '../../ui/StepHead.tsx'
import { HistoryLog } from './HistoryLog.tsx'
import styles from './Review.module.css'
import { ReviewRow } from './ReviewRow.tsx'
import { Summary } from './Summary.tsx'
import { TallyFigure } from './TallyFigure.tsx'

/** The key as a Latin letter or digit, so the shortcuts also work on a Hindi keyboard. */
const latinKey = ({ key, code }: KeyboardEvent) =>
  (/^[ -~]$/.test(key) ? key : code.replace(/^(Key|Digit)/, '')).toLowerCase()

export function Review({ slot, history, reviews, entries, dispatch, markSaved }: ReviewControls) {
  const { review } = useText()
  const announce = useAnnounce()
  const { action } = current(history)
  const { net, available, reviewed, total, complete } = scoreEntries(entries)

  // Say what changed, but not on every keystroke of a note.
  useEffect(() => {
    if (action && action.type !== 'note') announce(review.announce(slot, formatScore(net), complete, reviewed, total))
  }, [announce, review, action, slot, net, complete, reviewed, total])

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    const target = event.target as HTMLElement
    // Notes keep the browser's own editing keys.
    if (target.matches('textarea') || target.closest('dialog') || event.altKey) return
    const key = latinKey(event)

    if (event.ctrlKey || event.metaKey) {
      const back = key === 'z' && !event.shiftKey
      const forward = key === 'y' || (key === 'z' && event.shiftKey)
      if (back ? !canUndo(history) : !forward || !canRedo(history)) return
      event.preventDefault()
      dispatch({ type: 'travel', cursor: history.cursor + (back ? -1 : 1) })
      return
    }

    const row = target.closest<HTMLElement>('[data-rule]')
    const rule = RULES.find(({ id }) => id === row?.dataset.rule)
    if (!row || !rule) return
    const [first, second, none] = choicesFor(ruleById(rule.id))
    const status = { 1: first, 2: second, 0: none }[key]
    if (status) {
      event.preventDefault()
      dispatch({ type: 'decide', slot, id: rule.id, status })
      return
    }
    if (key === 'e') row.querySelector('textarea')?.focus()
    else if (key === 'j' || key === 'k')
      (key === 'j' ? row.nextElementSibling : row.previousElementSibling)?.querySelector<HTMLInputElement>('input:checked')?.focus()
    else return
    event.preventDefault()
  }

  return (
    <section id="review" className={`dark no-print ${styles.review}`} aria-labelledby="review-title">
      {/* Shortcuts are extra. Every row already works with its own radio buttons and text field. */}
      {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions */}
      <div className="wrap" onKeyDown={onKeyDown}>
        <StepHead step="review" title={review.title} line={review.line} more={review.more} figure={<TallyFigure />} />

        <div className={styles.workspace}>
          <div className={`paper ${styles.card}`}>
            <div className={styles.bar}>
              <Segmented
                legend={review.slots}
                className={styles.slots}
                options={SLOTS.map((name) => ({
                  value: name,
                  label: (
                    <>
                      <span>{review.name(name)}</span>{' '}
                      <span className="figures">{`${scoreEntries(reviews[name]).reviewed}/${TOTALS.rules}`}</span>
                    </>
                  ),
                }))}
                value={slot}
                onChange={(next: Slot) => dispatch({ type: 'switch', slot: next })}
              />
              <ul className={styles.help}>
                <li>{bold(review.help.rule)}</li>
                <li>{bold(review.help.penalty)}</li>
                <li>{bold(review.help.open)}</li>
              </ul>
            </div>
            <ol className={styles.rows} aria-label={review.name(slot)}>
              {RULES.map((rule) => (
                <ReviewRow key={rule.id} rule={rule} slot={slot} entry={entryFor(entries, rule.id)} dispatch={dispatch} />
              ))}
            </ol>
            <p className={styles.keys}>{rich(review.keys, { kbd: (key) => <kbd>{key}</kbd> })}</p>
            <a href="#summary" className={`dark ${styles.dock}`}>
              <span>{review.dock(slot, complete)}</span>
              <b className="figures">{formatScore(net)}</b>
              <span className="figures">{`${reviewed}/${total}`}</span>
              <span className="sr-only">{review.score(formatScore(net), available, complete)}</span>
            </a>
          </div>

          <div className={styles.side}>
            <Summary
              slot={slot}
              entries={entries}
              onReset={() => dispatch({ type: 'reset', slot })}
              onLoad={(loaded) => dispatch({ type: 'load', slot, entries: loaded })}
              onSaved={markSaved}
            />
            <HistoryLog history={history} onTravel={(cursor) => dispatch({ type: 'travel', cursor })} />
          </div>
        </div>
      </div>
    </section>
  )
}
