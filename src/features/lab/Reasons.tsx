import { type Finding, headlineFindings } from '../../domain/explain.ts'
import { formatPoints, ruleById, TOTALS } from '../../domain/rubric.ts'
import { dayName, formatTime, toMinutes } from '../../domain/time.ts'
import { traceFor } from '../../domain/trace.ts'
import { nearestOpenStart } from '../../domain/week.ts'
import type { Outcome, ScenarioControls } from '../../state/useScenario.ts'
import { Button } from '../../ui/Button.tsx'
import { RuleLink } from '../../ui/RuleLink.tsx'
import { tie } from '../../ui/text.ts'
import styles from './Reasons.module.css'

type Props = { outcome: Outcome; change: ScenarioControls['change'] }

/** Why the score is what it is, traced back to the runner's own words. */
export function Reasons({ outcome: { example, result, findings }, change }: Props) {
  const headline = headlineFindings(findings)
  const quiet = findings.filter((finding) => !headline.includes(finding) && finding.weight < 0)
  const slotConflict = result.evidence.work > 0 || result.evidence.night > 0
  const fix = slotConflict ? nearestOpenStart(example) : null

  return (
    <div>
      <ol className={styles.findings}>
        {headline.map((finding) => (
          <FindingItem key={finding.id} finding={finding} />
        ))}
      </ol>
      {quiet.length > 0 && (
        <p className={styles.quiet}>
          {quiet.length === TOTALS.penalties ? 'Penalties ' : 'Penalty '}
          {quiet.map((finding) => finding.id).join(' and ')} {quiet.length > 1 ? 'stay' : 'stays'} clear.
        </p>
      )}

      {slotConflict && (
        <div className={styles.fix}>
          {fix ? (
            <>
              <p>
                Closest {dayName(example.day)} start that fits: <b>{formatTime(toMinutes(fix.start))}</b>
              </p>
              <Button look="solid" onClick={() => change({ start: fix.start })}>
                Move it there
              </Button>
            </>
          ) : (
            <p>No {dayName(example.day)} start fits a run this long.</p>
          )}
        </div>
      )}
    </div>
  )
}

function FindingItem({ finding: { id, label, reason, active, points, weight } }: { finding: Finding }) {
  const { quote, beyond } = traceFor(id)
  return (
    <li className={styles.finding} data-active={active || undefined}>
      <p className={styles.rule}>
        <span className="id">{id}</span> <b>{label}</b>
        <span className="figures">{weight > 0 ? `${points} of ${weight}` : formatPoints(points)}</span>
      </p>
      <p className={styles.reason}>{tie(reason)}</p>
      {ruleById(id).basis === 'Prompt' ? (
        <blockquote className={styles.source}>
          <span>The request said</span>“{tie(quote)}”
        </blockquote>
      ) : (
        <p className={styles.source}>
          <span>My judgment</span>
          {beyond && tie(beyond)}
        </p>
      )}
      <RuleLink id={id} className={styles.link}>
        See rule {id} in the comparison
      </RuleLink>
    </li>
  )
}
