import { type ReactNode, useState } from 'react'
import { evaluate } from '../../../kit/scoring.ts'
import { type Criterion, formatPoints, isPenalty, ruleById, RULES } from '../../domain/rubric.ts'
import { STATUS_LABELS } from '../../state/reviews.ts'
import { Hatch } from '../../ui/Hatch.tsx'
import { RuleLink } from '../../ui/RuleLink.tsx'
import styles from './ScoreTape.module.css'

type Score = ReturnType<typeof evaluate>
type Result = Score['results'][number]

const outcomeOf = ({ weight }: Criterion, { points }: Result) =>
  weight > 0 ? (points > 0 ? 'earned' : 'missed') : points < 0 ? 'applied' : 'clear'

const worth = (rule: Criterion, points: number) =>
  rule.weight > 0 ? `${points} of ${rule.weight}` : points < 0 ? formatPoints(points) : `0, penalty of ${Math.abs(rule.weight)}`

/** Every rule on one line, drawn to scale, so 10 points looks like 10 points. */
export function ScoreTape({ score, focusId, children }: { score: Score; focusId: string; children?: ReactNode }) {
  const [hovered, setHovered] = useState<string | null>(null)
  const inspected = hovered ?? focusId
  const rule = ruleById(inspected)
  const result = score.results.find((item) => item.id === inspected)

  const segments = (group: readonly Criterion[]) =>
    group.map((item) => {
      const own = score.results.find((row) => row.id === item.id)
      if (!own) return null
      const outcome = outcomeOf(item, own)
      return (
        <li
          key={item.id}
          className={styles.segment}
          style={{ flexGrow: Math.abs(item.weight) }}
          data-outcome={outcome}
          data-inspected={item.id === inspected || undefined}
          onPointerEnter={(event) => event.pointerType === 'mouse' && setHovered(item.id)}
          onPointerLeave={() => setHovered(null)}
        >
          {outcome === 'missed' && <Hatch color="var(--salmon)" className={styles.hatch} />}
          <span className={`${styles.number} id`} aria-hidden="true">
            {item.id}
          </span>
          <span className="sr-only">
            {item.id} {item.label}: {STATUS_LABELS[own.status]}, {worth(item, own.points)} points
          </span>
        </li>
      )
    })

  return (
    <section className={styles.tape} aria-labelledby="tape-title">
      <header className={styles.head}>
        <h2 id="tape-title">Where the points come from</h2>
        {result && (
          <p className={styles.inspect} aria-hidden="true">
            <span className="id">{rule.id}</span> <b>{rule.label}</b> {STATUS_LABELS[result.status]},{' '}
            {worth(rule, result.points)}
          </p>
        )}
      </header>
      <div className={styles.lanes}>
        <ol className={styles.lane} aria-label="Points that can be earned" style={{ flexGrow: score.available }}>
          {segments(RULES.filter((item) => !isPenalty(item)))}
        </ol>
        <ol
          className={styles.lane}
          aria-label="Penalties"
          style={{ flexGrow: RULES.filter(isPenalty).reduce((sum, item) => sum - item.weight, 0) }}
        >
          {segments(RULES.filter(isPenalty))}
        </ol>
      </div>
      <div className={styles.foot}>
        <ul className={styles.key} aria-hidden="true">
          <li data-outcome="earned">Earned</li>
          <li data-outcome="missed">Not earned</li>
          <li data-outcome="clear">Penalty stayed clear</li>
          <li data-outcome="applied">Penalty applied</li>
        </ul>
        {children}
      </div>
      <details className={styles.sums}>
        <summary>Show the arithmetic</summary>
        <table>
          <caption className="sr-only">Every rule and the points it adds or removes</caption>
          <thead>
            <tr>
              <th scope="col">Rule</th>
              <th scope="col">Decision</th>
              <th scope="col">Points</th>
            </tr>
          </thead>
          <tbody>
            {RULES.map((item, i) => {
              const own = score.results[i]
              return (
                <tr key={item.id} data-outcome={own ? outcomeOf(item, own) : undefined}>
                  <th scope="row">
                    <span className="id">{item.id}</span> <RuleLink id={item.id}>{item.label}</RuleLink>
                  </th>
                  <td>{own && STATUS_LABELS[own.status]}</td>
                  <td className="figures">{own && worth(item, own.points)}</td>
                </tr>
              )
            })}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colSpan={2}>
                {score.earned} earned minus {score.deductions} deducted
              </th>
              <td className="figures">
                {score.net} of {score.available}
              </td>
            </tr>
          </tfoot>
        </table>
      </details>
    </section>
  )
}
