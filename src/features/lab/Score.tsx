import { formatPoints, formatScore, TOTALS } from '../../domain/rubric.ts'
import { useText } from '../../i18n/language.tsx'
import type { ScenarioControls } from '../../state/useScenario.ts'
import { Hatch } from '../../ui/Hatch.tsx'
import { Rolling } from '../../ui/Rolling.tsx'
import styles from './Score.module.css'
import { ShareTools } from './ShareTools.tsx'

/** The number, then the subtraction that leads to it. */
export function Score({ scenario }: { scenario: ScenarioControls }) {
  const text = useText()
  const { lab } = text
  const { outcome, beat } = scenario

  return (
    <div className={styles.score}>
      {outcome ? (
        <>
          <p className={styles.figure}>
            <span className="sr-only">
              {lab.scoreOf(formatScore(outcome.result.score.net), String(outcome.result.score.available))}
            </span>
            {/* On arrival it starts from full marks, so the first thing to see is points being lost. */}
            <Rolling
              className={`${styles.net} display-figures`}
              value={outcome.result.score.net}
              from={beat.count === 0 ? TOTALS.available : outcome.result.score.net}
              aria-hidden="true"
              data-testid="net"
            />
            <span className={styles.of} aria-hidden="true">
              {lab.of(String(outcome.result.score.available))}
            </span>
          </p>
          <Meter net={outcome.result.score.net} available={outcome.result.score.available} />
          <dl key={beat.count} className={`${styles.sum} figures`}>
            <div>
              <dt>{lab.most}</dt>
              <dd>{outcome.result.score.available}</dd>
            </div>
            {outcome.findings
              .filter((finding) => finding.active)
              .map(({ id, weight, points }) => (
                <div key={id} data-lost>
                  <dt>
                    <span className="id">{id}</span> <span>{text.rules[id].label}</span>
                  </dt>
                  <dd>{formatPoints(weight > 0 ? points - weight : points)}</dd>
                </div>
              ))}
            <div data-total>
              <dt>{lab.total}</dt>
              <dd>{formatScore(outcome.result.score.net)}</dd>
            </div>
          </dl>
        </>
      ) : (
        <p className={styles.none}>{lab.noScore}</p>
      )}
      <ShareTools scenario={scenario} />
    </div>
  )
}

/** Full marks as one bar. What the run lost is missing from the end of it. */
function Meter({ net, available }: { net: number; available: number }) {
  return (
    <div className={styles.meter} aria-hidden="true">
      {net < available && <Hatch color="rgb(255 186 168 / 0.85)" gap={7} />}
      <span style={{ transform: `scaleX(${net / available})` }} />
    </div>
  )
}
