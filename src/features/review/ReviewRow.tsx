import { type Dispatch, type KeyboardEvent, memo, useRef } from 'react'
import { type Criterion, formatPoints, isPenalty } from '../../domain/rubric.ts'
import { useText } from '../../i18n/language.tsx'
import { type Change, choicesFor, type Entry, NOTE_LIMIT, type Slot } from '../../state/reviews.ts'
import { Icon } from '../../ui/Icon.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import styles from './ReviewRow.module.css'

type Props = { rule: Criterion; slot: Slot; entry: Entry; dispatch: Dispatch<Change> }

const TONES = ['good', 'bad', 'quiet'] as const

let edits = 0

/** Memoized, so typing a note redraws one row instead of fourteen. */
export const ReviewRow = memo(function ReviewRow({ rule, slot, entry, dispatch }: Props) {
  const { review, rules, status: labels } = useText()
  const { id } = rule
  const words = rules[id]
  const choices = choicesFor(rule)
  // One visit to the note field is one step in the history.
  const edit = useRef('')

  function leaveNote(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Escape') return
    event.currentTarget.closest('li')?.querySelector<HTMLInputElement>('input:checked')?.focus()
  }

  return (
    <li id={`review-${id}`} className={styles.row} data-rule={id} data-tone={TONES[choices.indexOf(entry.status)]}>
      <span className={styles.icon}>
        <Icon name={id} size={24} />
      </span>
      <div className={styles.words}>
        <p className={styles.index}>
          <span className="id">{id}</span> <b>{words.label}</b>{' '}
          <span className={`${styles.weight} figures`} data-penalty={isPenalty(rule) || undefined}>
            {formatPoints(rule.weight)}
          </span>
        </p>
        <p className={styles.plain}>{words.plain}</p>
        <p className={styles.exact}>
          <b>{review.exact}</b> <span>{words.rule}</span>
        </p>
      </div>
      <Segmented
        legend={review.legend(id, words.label, words.rule)}
        className={styles.choice}
        options={choices.map((status, i) => ({ value: status, label: labels[status], tone: TONES[i] ?? 'quiet' }))}
        value={entry.status}
        onChange={(status) => dispatch({ type: 'decide', slot, id, status })}
      />
      <textarea
        className={styles.note}
        rows={1}
        maxLength={NOTE_LIMIT}
        aria-label={review.evidenceFor(id)}
        placeholder={review.evidence(words.evidence)}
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
