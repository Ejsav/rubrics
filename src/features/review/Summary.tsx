import { type ChangeEvent, useState } from 'react'
import { formatScore } from '../../domain/rubric.ts'
import { download } from '../../exports/download.ts'
import { reviewReport } from '../../exports/report.ts'
import { decodeReview, encodeReview } from '../../exports/reviewFile.ts'
import { describeRange, type Entries, hasEdits, scoreEntries, type Slot, tally } from '../../state/reviews.ts'
import { Button } from '../../ui/Button.tsx'
import { Dialog } from '../../ui/Dialog.tsx'
import { useTween } from '../../ui/useTween.ts'
import { plural } from '../../domain/time.ts'
import { RangeBar } from './RangeBar.tsx'
import styles from './Summary.module.css'

type Props = {
  slot: Slot
  entries: Entries
  onReset: () => void
  onLoad: (entries: Entries) => void
  onSaved: () => void
}

type Pending = { type: 'reset' } | { type: 'load'; entries: Entries }

export function Summary({ slot, entries, onReset, onLoad, onSaved }: Props) {
  const score = scoreEntries(entries)
  const { decisions, notes, backed } = tally(entries)
  const shown = useTween(score.net)
  const [pending, setPending] = useState<Pending | null>(null)
  const [error, setError] = useState<string | null>(null)
  const edited = hasEdits(entries)
  const other = slot === 'A' ? 'B' : 'A'

  async function openFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return
    const result = decodeReview(await file.text())
    // Lets the same file be picked again after a fix.
    input.value = ''
    setError(result.ok ? null : result.error)
    if (!result.ok) return
    if (edited) setPending({ type: 'load', entries: result.entries })
    else onLoad(result.entries)
  }

  function confirm() {
    if (pending?.type === 'load') onLoad(pending.entries)
    else onReset()
    setPending(null)
  }

  return (
    <section id="summary" className={`dark ${styles.summary}`} aria-labelledby="summary-title">
      <header>
        <h3 id="summary-title">Review {slot}</h3>
        <p className={styles.state} data-complete={score.complete || undefined} data-testid="review-state">
          {score.complete ? 'Complete' : 'Provisional'}
        </p>
      </header>

      <p className={styles.figure}>
        <span className="sr-only">
          {score.complete ? 'Score' : 'Score so far'} {formatScore(score.net)} of {score.available}
        </span>
        <span className={`${styles.net} display-figures`} aria-hidden="true" data-testid="review-net">
          {formatScore(Math.round(shown))}
        </span>
        <span className={styles.of} aria-hidden="true">
          of {score.available}
        </span>
      </p>

      <RangeBar net={score.net} low={score.low} high={score.high} />
      <p className={styles.range}>
        {score.complete ? (
          'Every rule is decided, so the score is settled.'
        ) : (
          <>
            Can still land anywhere from <b className="figures">{describeRange(score)}</b>
          </>
        )}
      </p>

      <dl className={`${styles.facts} figures`}>
        <div>
          <dt>Earned</dt>
          <dd>{score.earned}</dd>
        </div>
        <div>
          <dt>Deducted</dt>
          <dd>{score.deductions}</dd>
        </div>
        <div>
          <dt>Reviewed</dt>
          <dd>
            {score.reviewed} of {score.total}
          </dd>
        </div>
        <div>
          <dt>
            <span className="sr-only">Decisions </span>With evidence
          </dt>
          <dd>
            {backed} of {decisions}
          </dd>
        </div>
      </dl>

      <div className={styles.files}>
        <Button
          look="solid"
          disabled={!edited}
          onClick={() => {
            download(`5k-review-${slot.toLowerCase()}.json`, encodeReview(slot, entries, new Date()), 'application/json')
            onSaved()
          }}
        >
          Download JSON
        </Button>
        <Button
          disabled={!edited}
          onClick={() => download(`5k-review-${slot.toLowerCase()}.md`, reviewReport(slot, entries), 'text/markdown')}
        >
          Report
        </Button>
        <label className={styles.open}>
          Load a file
          <input type="file" accept=".json,application/json" onChange={(event) => void openFile(event)} />
        </label>
        <Button disabled={!edited} onClick={() => setPending({ type: 'reset' })}>
          Reset
        </Button>
      </div>
      {error && (
        <p role="alert" className={styles.error}>
          {error} Review {slot} was not changed.
        </p>
      )}

      {pending && (
        <Dialog title={pending.type === 'reset' ? `Reset review ${slot}?` : `Replace review ${slot}?`} onClose={() => setPending(null)}>
          <p className={styles.warning}>
            This clears {plural(decisions, 'decision')} and {plural(notes, 'note')}. Review {other} stays as it is, and you can
            still undo this from the history.
          </p>
          <div className={styles.confirm}>
            <Button look="danger" onClick={confirm}>
              {pending.type === 'reset' ? `Reset review ${slot}` : `Replace review ${slot}`}
            </Button>
            <Button onClick={() => setPending(null)}>Keep it</Button>
          </div>
        </Dialog>
      )}
    </section>
  )
}
