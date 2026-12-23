import { useState } from 'react'
import { evaluate } from '../../../kit/scoring.ts'
import { type Criterion, formatScore, isPenalty, type RuleId, ruleById, RULES } from '../../domain/rubric.ts'
import { useText } from '../../i18n/language.tsx'
import { Hatch } from '../../ui/Hatch.tsx'
import { RuleLink } from '../../ui/RuleLink.tsx'
import styles from './ScoreTape.module.css'

type Score = ReturnType<typeof evaluate>
type Result = Score['results'][number]

const outcomeOf = ({ weight }: Criterion, { points }: Result) =>
  weight > 0 ? (points > 0 ? 'earned' : 'missed') : points < 0 ? 'applied' : 'clear'

/** Every rule on one line, drawn to scale, so 10 points looks like 10 points. */
export function ScoreTape({ score, focusId }: { score: Score; focusId: RuleId }) {
  const text = useText()
  const { tape, closer } = text
  const [hovered, setHovered] = useState<RuleId | null>(null)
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
            {text.lab.lamp(item.id, text.rules[item.id].label, text.status[own.status], tape.worth(own.points, item.weight))}
          </span>
        </li>
      )
    })

  return (
    <section aria-label={closer.tape.title}>
      {result && (
        <p className={styles.inspect} aria-hidden="true">
          {text.lab.lamp(rule.id, text.rules[rule.id].label, text.status[result.status], tape.worth(result.points, rule.weight))}
        </p>
      )}
      <div className={styles.lanes}>
        <ol className={styles.lane} aria-label={tape.earnable} style={{ flexGrow: score.available }}>
          {segments(RULES.filter((item) => !isPenalty(item)))}
        </ol>
        <ol
          className={styles.lane}
          aria-label={tape.penalties}
          style={{ flexGrow: RULES.filter(isPenalty).reduce((sum, item) => sum - item.weight, 0) }}
        >
          {segments(RULES.filter(isPenalty))}
        </ol>
      </div>
      <ul className={styles.key} aria-hidden="true">
        <li data-outcome="earned">{tape.earned}</li>
        <li data-outcome="missed">{tape.missed}</li>
        <li data-outcome="clear">{tape.clear}</li>
        <li data-outcome="applied">{tape.applied}</li>
      </ul>
      <div className={styles.sums}>
        <table>
          <caption className="sr-only">{tape.caption}</caption>
          <thead>
            <tr>
              <th scope="col">{tape.rule}</th>
              <th scope="col">{tape.decision}</th>
              <th scope="col">{tape.points}</th>
            </tr>
          </thead>
          <tbody>
            {RULES.map((item, i) => {
              const own = score.results[i]
              return (
                <tr key={item.id} data-outcome={own ? outcomeOf(item, own) : undefined}>
                  <th scope="row">
                    <span className={styles.rule}>
                      <span className="id">{item.id}</span> <RuleLink id={item.id}>{text.rules[item.id].label}</RuleLink>
                    </span>
                  </th>
                  <td>{own && text.status[own.status]}</td>
                  <td className="figures">{own && tape.worth(own.points, item.weight)}</td>
                </tr>
              )
            })}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colSpan={2}>
                {tape.sum(score.earned, score.deductions)}
              </th>
              <td className="figures">{text.lab.outOf(formatScore(score.net), score.available)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  )
}
