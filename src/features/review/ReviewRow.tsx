import { type Dispatch, type KeyboardEvent, memo, useRef } from 'react'
import { type Criterion, formatPoints, isPenalty } from '../../domain/rubric.ts'
import { traceFor } from '../../domain/trace.ts'
import { type Change, choicesFor, type Entry, NOTE_LIMIT, type Slot, STATUS_LABELS } from '../../state/reviews.ts'
import { Segmented } from '../../ui/Segmented.tsx'
import { tie } from '../../ui/text.ts'
import styles from './ReviewRow.module.css'

type Props = { rule: Criterion; slot: Slot; entry: Entry; dispatch: Dispatch<Change> }

const TONES = ['good', 'bad', 'quiet'] as const

let edits = 0

/** Memoized, so typing a note redraws one row instead of fourteen. */
export const ReviewRow = memo(function ReviewRow({ rule, slot, entry, dispatch }: Props) {
  const { id } = rule
  // One visit to the note field is one step in the history.
  const edit = useRef('')

  function leaveNote(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Escape') return
    event.currentTarget.closest('li')?.querySelector<HTMLInputElement>('input:checked')?.focus()
  }

  return (
    <li id={`review-${id}`} className={styles.row} data-rule={id} data-status={entry.status}>
      <p className={styles.index}>
        <span className="id">{id}</span> <b>{rule.label}</b>{' '}
        <span className={`${styles.weight} figures`} data-penalty={isPenalty(rule) || undefined}>
          {formatPoints(rule.weight)}
        </span>
      </p>
      <p className={styles.rule}>{tie(rule.rule)}</p>
      <Segmented
        legend={`Rule ${id}, ${rule.label}: ${rule.rule}`}
        className={styles.choice}
        options={choicesFor(rule).map((status, i) => ({
          value: status,
          label: STATUS_LABELS[status],
          tone: TONES[i] ?? 'quiet',
        }))}
        value={entry.status}
        onChange={(status) => dispatch({ type: 'decide', slot, id, status })}
      />
      <textarea
        className={styles.note}
        rows={1}
        maxLength={NOTE_LIMIT}
        aria-label={`Evidence for rule ${id}`}
        placeholder={`Evidence. ${traceFor(id).evidence}`}
        value={entry.note}
        onFocus={() => {
          edit.current = `note-${++edits}`
        }}
        onKeyDown={leaveNote}
        onChange={(event) => dispatch({ type: 'note', slot, id, note: event.target.value, edit: edit.current })}
      />
    </li>
  )
})
