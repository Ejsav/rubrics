import type { CSSProperties } from 'react'
import type { Status } from '../../../kit/scoring.ts'
import { RULES } from '../../domain/rubric.ts'
import { useText } from '../../i18n/language.tsx'
import { type Entries, entryFor, type Slot } from '../../state/reviews.ts'
import { Hatch } from '../../ui/Hatch.tsx'
import styles from './OutcomeStrip.module.css'

type Props = { a: Entries; b: Entries; disputed: readonly string[] }

const outcomeOf = (status: Status) =>
  status === 'unreviewed' ? 'open' : status === 'met' || status === 'clear' ? 'pass' : 'fail'

/** Both reviews side by side, one column per rule. The list under it says the same in words. */
export function OutcomeStrip({ a, b, disputed }: Props) {
  const { agreement, status } = useText()
  return (
    <figure className={styles.strip}>
      <table>
        <caption className="sr-only">{agreement.grid}</caption>
        <thead>
          <tr>
            <td />
            {RULES.map(({ id }, i) => (
              <th
                key={id}
                scope="col"
                className="id"
                data-disputed={disputed.includes(id) || undefined}
                style={{ '--i': i } as CSSProperties}
              >
                {id}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <Row name="A" entries={a} />
          <Row name="B" entries={b} />
        </tbody>
      </table>
      <figcaption>
        <ul className={styles.key} aria-hidden="true">
          <li data-outcome="pass">{agreement.pass}</li>
          <li data-outcome="fail">{agreement.fail}</li>
          <li data-outcome="open">{status.unreviewed}</li>
          <li data-disputed>{agreement.disagreement}</li>
        </ul>
      </figcaption>
    </figure>
  )
}

function Row({ name, entries }: { name: Slot; entries: Entries }) {
  const { rules, status: labels } = useText()
  return (
    <tr>
      <th scope="row">{name}</th>
      {RULES.map(({ id }, i) => {
        const { status } = entryFor(entries, id)
        const outcome = outcomeOf(status)
        return (
          <td
            key={id}
            data-outcome={outcome}
            title={`${id} ${rules[id].label}: ${labels[status]}`}
            style={{ '--i': i } as CSSProperties}
          >
            {outcome === 'fail' && <Hatch color="var(--brick)" ground="#ffe4dc" gap={7} />}
            <span className="sr-only">{labels[status]}</span>
          </td>
        )
      })}
    </tr>
  )
}
