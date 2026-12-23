import type { Status } from '../../../kit/scoring.ts'
import { RULES } from '../../domain/rubric.ts'
import { type Entries, entryFor, STATUS_LABELS } from '../../state/reviews.ts'
import { Hatch } from '../../ui/Hatch.tsx'
import styles from './OutcomeStrip.module.css'

type Props = { a: Entries; b: Entries; disputed: readonly string[] }

const outcomeOf = (status: Status) =>
  status === 'unreviewed' ? 'open' : status === 'met' || status === 'clear' ? 'pass' : 'fail'

/** Both reviews side by side, one column per rule. The list under it says the same in words. */
export function OutcomeStrip({ a, b, disputed }: Props) {
  return (
    <figure className={styles.strip}>
      <table>
        <caption className="sr-only">Every decision in both reviews, by rule</caption>
        <thead>
          <tr>
            <td />
            {RULES.map(({ id }) => (
              <th key={id} scope="col" className="id" data-disputed={disputed.includes(id) || undefined}>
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
          <li data-outcome="pass">Met or clear</li>
          <li data-outcome="fail">Missed or triggered</li>
          <li data-outcome="open">Unreviewed</li>
          <li data-disputed>Disagreement</li>
        </ul>
      </figcaption>
    </figure>
  )
}

function Row({ name, entries }: { name: string; entries: Entries }) {
  return (
    <tr>
      <th scope="row">{name}</th>
      {RULES.map(({ id, label }) => {
        const { status } = entryFor(entries, id)
        const outcome = outcomeOf(status)
        return (
          <td key={id} data-outcome={outcome} title={`${id} ${label}: ${STATUS_LABELS[status]}`}>
            {outcome === 'fail' && <Hatch color="var(--brick)" ground="#ffe4dc" gap={7} />}
            <span className="sr-only">{STATUS_LABELS[status]}</span>
          </td>
        )
      })}
    </tr>
  )
}
