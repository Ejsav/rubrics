import type { Outcome } from '../../state/useScenario.ts'
import styles from './Score.module.css'

type Props = { outcome: Outcome | null; /** The score as currently animated. */ shown: number }

export function Score({ outcome, shown }: Props) {
  if (!outcome) {
    return (
      <div>
        <p className={`${styles.figure} ${styles.none}`}>No score</p>
        <p className={styles.split}>Fix the start time or length to score this run.</p>
      </div>
    )
  }

  const { net, earned, deductions, available } = outcome.result.score
  return (
    <div>
      <p className={styles.figure}>
        <span className="sr-only">
          Score {net} of {available}
        </span>
        <span className={`${styles.net} display-figures`} aria-hidden="true" data-testid="net">
          {Math.round(shown)}
        </span>
        <span className={styles.of} aria-hidden="true">
          of {available}
        </span>
      </p>
      <p className={`${styles.split} figures`}>
        <span>{earned} earned</span>
        <span data-off={earned === available || undefined}>{available - earned} not earned</span>
        <span data-off={deductions === 0 || undefined}>{deductions} deducted</span>
      </p>
    </div>
  )
}
