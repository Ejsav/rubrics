import { type ChangeEvent, useState } from 'react'
import { formatScore } from '../../domain/rubric.ts'
import { download, fileName } from '../../exports/download.ts'
import { reviewReport } from '../../exports/report.ts'
import { decodeReview, encodeReview, type LoadError } from '../../exports/reviewFile.ts'
import { useLanguage } from '../../i18n/language.tsx'
import { bold } from '../../i18n/rich.tsx'
import { type Entries, hasEdits, scoreEntries, type Slot, tally } from '../../state/reviews.ts'
import { Button } from '../../ui/Button.tsx'
import { Dialog } from '../../ui/Dialog.tsx'
import { Rolling } from '../../ui/Rolling.tsx'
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
  const { locale, text } = useLanguage()
  const { review, lab } = text
  const score = scoreEntries(entries)
  const { decisions, notes, backed } = tally(entries)
  const [pending, setPending] = useState<Pending | null>(null)
  const [error, setError] = useState<LoadError | null>(null)
  const edited = hasEdits(entries)
  const name = `5k-review-${slot.toLowerCase()}`

  async function openFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return
    // A file that cannot be read at all gets the same answer as one with nothing useful in it.
    const result = decodeReview(await file.text().catch(() => ''))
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
    <section id="summary" className={styles.summary} aria-labelledby="summary-title">
      <header>
        <h3 id="summary-title">{review.name(slot)}</h3>
        <p className={styles.state} data-complete={score.complete || undefined} data-testid="review-state">
          {score.complete ? review.complete : review.provisional}
        </p>
      </header>

      <p className={styles.figure}>
        <span className="sr-only">{review.score(formatScore(score.net), score.available, score.complete)}</span>
        <Rolling className={`${styles.net} display-figures`} value={score.net} aria-hidden="true" data-testid="review-net" />
        <span className={styles.of} aria-hidden="true">
          {lab.of(String(score.available))}
        </span>
      </p>

      <RangeBar net={score.net} low={score.low} high={score.high} />
      <p className={styles.range}>
        {score.complete ? review.settled : bold(review.open(review.range(score.low, score.high)))}
      </p>

      <dl className={`${styles.facts} figures`}>
        <div>
          <dt>{review.earned}</dt>
          <dd>{score.earned}</dd>
        </div>
        <div>
          <dt>{review.deducted}</dt>
          <dd>{score.deductions}</dd>
        </div>
        <div>
          <dt>{review.reviewed}</dt>
          <dd>{review.count(score.reviewed, score.total)}</dd>
        </div>
        <div>
          <dt>{review.backed}</dt>
          <dd>{review.count(backed, decisions)}</dd>
        </div>
      </dl>

      <div className={styles.files}>
        <Button
          look="solid"
          disabled={!edited}
          onClick={() => {
            download(fileName(name, 'json', locale), encodeReview(slot, entries, new Date()), 'application/json')
            onSaved()
          }}
        >
          {review.json}
        </Button>
        <Button
          disabled={!edited}
          onClick={() => download(fileName(name, 'md', locale), reviewReport(slot, entries, text), 'text/markdown')}
        >
          {review.report}
        </Button>
        <label className={styles.open}>
          <span>{review.load}</span>
          <input type="file" accept=".json,application/json" onChange={(event) => void openFile(event)} />
        </label>
        <Button disabled={!edited} onClick={() => setPending({ type: 'reset' })}>
          {review.reset}
        </Button>
      </div>
      {error && (
        <p role="alert" className={styles.error}>
          {`${text.loadError(error)} ${review.unchanged(slot)}`}
        </p>
      )}

      {pending && (
        <Dialog
          title={pending.type === 'reset' ? review.resetAsk(slot) : review.replaceAsk(slot)}
          onClose={() => setPending(null)}
        >
          <p className={styles.warning}>
            {review.clears(text.decisions(decisions), text.notes(notes), slot === 'A' ? 'B' : 'A')}
          </p>
          <div className={styles.confirm}>
            <Button look="danger" onClick={confirm}>
              {pending.type === 'reset' ? review.resetDo(slot) : review.replaceDo(slot)}
            </Button>
            <Button onClick={() => setPending(null)}>{review.keep}</Button>
          </div>
        </Dialog>
      )}
    </section>
  )
}
