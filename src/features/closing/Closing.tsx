import { describeSlot, headlineFindings, explain } from '../../domain/explain.ts'
import { RULES, TOTALS } from '../../domain/rubric.ts'
import { runScenario, STARTING_EXAMPLE } from '../../domain/scenario.ts'
import { dayName } from '../../domain/time.ts'
import { rubricCsv } from '../../exports/csv.ts'
import { download } from '../../exports/download.ts'
import { Button, LinkButton } from '../../ui/Button.tsx'
import { tie } from '../../ui/text.ts'
import styles from './Closing.module.css'

const SATURDAY = 5
const PAIR = [STARTING_EXAMPLE, { ...STARTING_EXAMPLE, day: SATURDAY }].map((example) => {
  const result = runScenario(example)
  const conflict = headlineFindings(explain(example, result)).some((finding) => finding.active)
  return { example, conflict, net: result.score.net }
})

export function Closing() {
  return (
    <>
      <section id="learned" className={`dark no-print ${styles.closing}`} aria-labelledby="learned-title">
        <div className={`wrap ${styles.inner}`}>
          <div>
            <h2 id="learned-title" className="eyebrow">
              What I learned
            </h2>
            <p className={styles.lesson}>
              A start time can look right even when the workout runs into work. I learned to check the whole time slot and score
              that separately from whether the plan listed a start time. That makes it easier to point to the exact reason a plan
              lost points.
            </p>
          </div>

          <table className={styles.pair}>
            <caption>Same time, different result</caption>
            <thead className="sr-only">
              <tr>
                <th scope="col">Day</th>
                <th scope="col">Time</th>
                <th scope="col">Result</th>
                <th scope="col">Score</th>
              </tr>
            </thead>
            <tbody>
              {PAIR.map(({ example, conflict, net }) => (
                <tr key={example.day}>
                  <th scope="row">{dayName(example.day)}</th>
                  <td>{tie(describeSlot(example))}</td>
                  <td data-conflict={conflict || undefined}>{conflict ? 'Work overlap' : 'Fits the schedule'}</td>
                  <td className="figures">{net}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className={styles.method}>
            <h3>How this was made</h3>
            <p>
              The original checklist was written by AI. The revised rules, weights and thresholds are choices I made for this
              exercise. Demo scores come from fixed arithmetic in your browser, so the same settings always give the same score out
              of {TOTALS.available}. The training limits are there to make the rubric testable. They are not medical or coaching
              advice.
            </p>
            <div className={styles.links}>
              <LinkButton href="?view=sheet" target="_blank">
                One-page sheet<span className="sr-only">, opens in a new tab</span>
              </LinkButton>
              <Button onClick={() => download('5k-rubric.csv', rubricCsv(RULES), 'text/csv')}>Rubric CSV</Button>
            </div>
          </div>
        </div>
      </section>
      <footer className={`dark no-print ${styles.footer}`}>
        <div className="wrap">
          <p>5K Rubric Lab, by Eric Jokl</p>
          <a href="#lab">Back to the top</a>
        </div>
      </footer>
    </>
  )
}
