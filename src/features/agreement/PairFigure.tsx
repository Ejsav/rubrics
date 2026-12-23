import type { CSSProperties } from 'react'
import type { RuleId } from '../../domain/rubric.ts'
import { useText } from '../../i18n/language.tsx'
import { Icon } from '../../ui/Icon.tsx'
import styles from './PairFigure.module.css'

const ROWS: readonly { id: RuleId; a: boolean; b: boolean }[] = [
  { id: '08', a: true, b: true },
  { id: '07', a: true, b: false },
  { id: '12', a: false, b: false },
]

/** Two people, one plan, three rules. They split on one of them. */
export function PairFigure() {
  const { agreement, rules } = useText()
  return (
    <table className={styles.pair} role="presentation">
      <thead>
        <tr>
          <td />
          <th>A</th>
          <th>B</th>
          <td />
        </tr>
      </thead>
      <tbody>
        {ROWS.map(({ id, a, b }, i) => (
          <tr key={id} data-same={a === b || undefined} style={{ '--i': i } as CSSProperties}>
            <th>{rules[id].label}</th>
            {[a, b].map((met, side) => (
              <td key={side} className={styles.mark} data-met={met || undefined}>
                <Icon name={met ? 'check' : 'cross'} size={22} />
              </td>
            ))}
            <td className={styles.result}>
              <span>{a === b ? agreement.figure.same : agreement.figure.different}</span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
