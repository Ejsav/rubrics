import { useText } from '../../i18n/language.tsx'
import { Icon } from '../../ui/Icon.tsx'
import styles from './WeeksFigure.module.css'

const WEEKS = [1, 2, 3, 4, 5, 6]
const ASKED = 4

/** Rule 01 before and after. The old words let a six-week plan through, the new ones stop at four. */
export function WeeksFigure() {
  const { compare, rules, quoted } = useText()
  const { vague, test } = rules['01']
  const { before, after, passes, fails } = compare.figure
  return (
    <div className={styles.figure}>
      {[
        { kind: 'old', title: before, words: vague ?? '', note: passes },
        { kind: 'new', title: after, words: test, note: fails },
      ].map(({ kind, title, words, note }) => (
        <div key={kind} className={styles.rule} data-kind={kind}>
          <p>
            <span>{title}</span>{' '}
            <b>
              <mark>{quoted(words)}</mark>
            </b>
          </p>
          <ol>
            {WEEKS.map((week) => (
              <li key={week} data-extra={week > ASKED || undefined} style={{ ['--i' as string]: week }}>
                <span>{week}</span>
              </li>
            ))}
          </ol>
          <p className={styles.note}>
            <Icon name={kind === 'old' ? 'check' : 'cross'} size={20} />
            <span>{note}</span>
          </p>
        </div>
      ))}
    </div>
  )
}
