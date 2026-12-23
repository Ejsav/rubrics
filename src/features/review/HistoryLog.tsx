import type { Catalog } from '../../i18n/en.ts'
import { useText } from '../../i18n/language.tsx'
import { canRedo, canUndo } from '../../state/history.ts'
import type { Change, ReviewHistory } from '../../state/reviews.ts'
import { Button } from '../../ui/Button.tsx'
import styles from './HistoryLog.module.css'

type Props = { history: ReviewHistory; onTravel: (cursor: number) => void }

function describe(change: Change, { review, rules, status }: Catalog): string {
  switch (change.type) {
    case 'decide':
      return review.decided(change.id, rules[change.id].label, status[change.status])
    case 'note':
      return change.note.trim() ? review.noted(change.id, rules[change.id].label) : review.cleared(change.id)
    case 'reset':
      return review.wasReset
    case 'load':
      return review.wasLoaded
  }
}

/** Every change in order. Moving back keeps the later steps until something new replaces them. */
export function HistoryLog({ history, onTravel }: Props) {
  const text = useText()
  const { review } = text
  const { steps, cursor } = history
  return (
    <section className={styles.history} aria-labelledby="history-title">
      <header>
        <h3 id="history-title">{review.history}</h3>
        <div>
          <Button disabled={!canUndo(history)} onClick={() => onTravel(cursor - 1)}>
            {review.undo}
          </Button>
          <Button disabled={!canRedo(history)} onClick={() => onTravel(cursor + 1)}>
            {review.redo}
          </Button>
        </div>
      </header>
      {steps.length === 1 ? (
        <p className={styles.empty}>{review.noHistory}</p>
      ) : (
        <ol className={styles.steps} reversed>
          {steps
            .map(({ key, action }, i) => (
              <li key={key} data-undone={i > cursor || undefined}>
                <button type="button" aria-current={i === cursor ? 'step' : undefined} onClick={() => onTravel(i)}>
                  <span className="id" aria-hidden="true">
                    {action?.slot ?? '·'}
                  </span>
                  <span>
                    {action ? (
                      <>
                        <span className="sr-only">{`${review.name(action.slot)}, `}</span>
                        <span>{describe(action, text)}</span>
                      </>
                    ) : (
                      review.begin
                    )}
                  </span>
                </button>
              </li>
            ))
            .reverse()}
        </ol>
      )}
    </section>
  )
}
