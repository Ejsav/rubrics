import { canRedo, canUndo } from '../../state/history.ts'
import { describeChange, type ReviewHistory } from '../../state/reviews.ts'
import { Button } from '../../ui/Button.tsx'
import styles from './HistoryLog.module.css'

type Props = { history: ReviewHistory; onTravel: (cursor: number) => void }

/** Every change in order. Moving back keeps the later steps until something new replaces them. */
export function HistoryLog({ history, onTravel }: Props) {
  const { steps, cursor } = history
  return (
    <section className={styles.history} aria-labelledby="history-title">
      <header>
        <h3 id="history-title">History</h3>
        <Button disabled={!canUndo(history)} onClick={() => onTravel(cursor - 1)}>
          Undo
        </Button>
        <Button disabled={!canRedo(history)} onClick={() => onTravel(cursor + 1)}>
          Redo
        </Button>
      </header>
      {steps.length === 1 ? (
        <p className={styles.empty}>Each decision lands here, so you can step back to any point.</p>
      ) : (
        <ol className={styles.steps} reversed>
          {steps
            .map((step, i) => (
              <li key={step.key} data-undone={i > cursor || undefined}>
                <button type="button" aria-current={i === cursor ? 'step' : undefined} onClick={() => onTravel(i)}>
                  <span className="id" aria-hidden="true">
                    {step.action?.slot ?? '·'}
                  </span>
                  <span>
                    {step.action ? (
                      <>
                        <span className="sr-only">Review {step.action.slot}, </span>
                        {describeChange(step.action)}
                      </>
                    ) : (
                      'Start'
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
