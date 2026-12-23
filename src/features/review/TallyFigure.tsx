import type { CSSProperties } from 'react'
import { ruleById } from '../../domain/rubric.ts'
import { useText } from '../../i18n/language.tsx'
import { Icon } from '../../ui/Icon.tsx'
import styles from './TallyFigure.module.css'

const MARKS = [
  { rule: ruleById('01'), met: true },
  { rule: ruleById('02'), met: true },
  { rule: ruleById('09'), met: false },
]
/** What the total passes through: 0, 80, 170. The missed rule adds nothing, so it stays there. */
const SUMS = MARKS.filter(({ met }) => met).reduce<number[]>((sums, { rule }) => [...sums, (sums.at(-1) ?? 0) + rule.weight], [0])

/** Three marked rules and the total they add up to. */
export function TallyFigure() {
  const { rules, status, tape, lab } = useText()
  return (
    <div className={styles.card}>
      <ol>
        {MARKS.map(({ rule, met }, i) => (
          <li key={rule.id} data-met={met || undefined} style={{ '--i': i } as CSSProperties}>
            <Icon name={rule.id} size={24} />
            <span>{rules[rule.id].label}</span>
            <b className={styles.stamp}>
              <Icon name={met ? 'check' : 'cross'} size={18} />
              <span>{status[met ? 'met' : 'missed']}</span>
            </b>
            <span className={`${styles.points} figures`}>{tape.worth(met ? rule.weight : 0, rule.weight)}</span>
          </li>
        ))}
      </ol>
      <p className={styles.total}>
        <span>{lab.total}</span>
        <span className={`${styles.reel} figures`}>
          {/* The last number is the answer. The ones above it only pass by. */}
          {SUMS.map((sum, i) => (
            <span key={sum} data-last={i === SUMS.length - 1 || undefined}>
              {sum}
            </span>
          ))}
        </span>
      </p>
    </div>
  )
}
