import type { Status } from '../../../kit/scoring.ts'
import { type Finding, headlineFindings, LIVE_RULES } from '../../domain/explain.ts'
import { formatPoints, isPenalty, ruleById, RULES, TOTALS } from '../../domain/rubric.ts'
import { toMinutes } from '../../domain/time.ts'
import { nearestOpenStart } from '../../domain/week.ts'
import { useText } from '../../i18n/language.tsx'
import { bold } from '../../i18n/rich.tsx'
import type { Outcome, ScenarioControls } from '../../state/useScenario.ts'
import { Button } from '../../ui/Button.tsx'
import { Hatch } from '../../ui/Hatch.tsx'
import { Icon } from '../../ui/Icon.tsx'
import { RuleLink } from '../../ui/RuleLink.tsx'
import styles from './Rules.module.css'

type Props = { outcome: Outcome | null; beat: number; change: ScenarioControls['change'] }

const passes = (status: Status) => status === 'met' || status === 'clear'

/** All 14 rules as lamps, then what the run did to them, in plain words first. */
export function Rules({ outcome, beat, change }: Props) {
  const text = useText()
  const { lab } = text
  if (!outcome) return <p className={styles.waiting}>{lab.fixInput}</p>

  const { results } = outcome.result.score
  const headline = headlineFindings(outcome.findings)
  return (
    <div className={styles.rules}>
      <ol className={styles.lamps}>
        {RULES.map((rule, i) => {
          const result = results[i]
          if (!result) return null
          const passed = passes(result.status)
          const points = isPenalty(rule) ? formatPoints(result.points) : lab.outOf(String(result.points), rule.weight)
          const name = lab.lamp(rule.id, text.rules[rule.id].label, text.status[result.status], points)
          return (
            <li key={rule.id}>
              <RuleLink id={rule.id} className={styles.lamp} data-off={!passed || undefined} aria-label={name} title={name}>
                {!passed && <Hatch color="rgb(255 186 168 / 0.4)" gap={7} className={styles.hatch} />}
                <Icon name={rule.id} size={22} />
              </RuleLink>
            </li>
          )
        })}
      </ol>
      <p className={styles.count}>{lab.passing(results.filter(({ status }) => passes(status)).length, RULES.length)}</p>

      <div key={beat} className={styles.findings}>
        {!headline.some((finding) => finding.active) && <p className={styles.verdict}>{text.fits}</p>}
        <ol>
          {headline.map((finding) => (
            <FindingItem key={finding.id} finding={finding} />
          ))}
        </ol>
      </div>
      <Fix outcome={outcome} change={change} />
      <p className={styles.note}>{lab.assumed(LIVE_RULES, TOTALS.rules - LIVE_RULES.length)}</p>
    </div>
  )
}

function FindingItem({ finding: { id, reason, active, points, weight } }: { finding: Finding }) {
  const text = useText()
  const { label, quote, beyond } = text.rules[id]
  return (
    <li className={styles.finding} data-active={active || undefined}>
      {active && <p className={styles.verdict}>{text.verdict[id]}</p>}
      <p className={styles.reason}>{text.reason(reason)}</p>
      <p className={styles.rule}>
        <span className="id">{id}</span> <b>{label}</b>
        <span className="figures">{weight > 0 ? text.lab.outOf(String(points), weight) : formatPoints(points)}</span>
      </p>
      <details className={styles.why}>
        <summary className="reveal">{text.lab.why}</summary>
        {ruleById(id).basis === 'Prompt' ? (
          <blockquote>
            <b>{text.lab.requestSaid}</b>
            <span>{text.quoted(quote)}</span>
          </blockquote>
        ) : (
          <p>
            <b>{text.lab.myJudgment}</b>
            <span>{beyond}</span>
          </p>
        )}
      </details>
      <RuleLink id={id} className={styles.link}>
        {text.lab.seeRule(id)}
      </RuleLink>
    </li>
  )
}

/** Offers the closest start on the same day that would lose nothing. */
function Fix({ outcome: { example, result }, change }: { outcome: Outcome; change: ScenarioControls['change'] }) {
  const text = useText()
  if (result.evidence.work <= 0 && result.evidence.night <= 0) return null
  const fix = nearestOpenStart(example)
  const day = text.day(example.day)
  return (
    <div className={styles.fix}>
      {fix ? (
        <>
          <p>{bold(text.lab.closest(day, text.time(toMinutes(fix.start))))}</p>
          <Button look="solid" onClick={() => change({ start: fix.start }, 'full')}>
            {text.lab.move}
          </Button>
        </>
      ) : (
        <p>{text.lab.noFit(day)}</p>
      )}
    </div>
  )
}

