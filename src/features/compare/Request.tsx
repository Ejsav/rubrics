import { ruleById } from '../../domain/rubric.ts'
import { tracePrompt } from '../../domain/trace.ts'
import { RuleLink } from '../../ui/RuleLink.tsx'
import { tie } from '../../ui/text.ts'
import styles from './Request.module.css'

/** The runner's message in brief, with the full text and its links to the rules one click away. */
export function Request() {
  return (
    <div className={`no-print ${styles.request}`}>
      <h3>The request</h3>
      <div>
        <p className={styles.summary}>
          {tie(
            'A beginner returning to cardio after five years wants four weeks of 5K training, with five workout days and two rest days each week. Use parks near Downtown Brooklyn or Park Slope, avoid weekday work hours from 9 AM to 5 PM and list each session’s time, location and exercises in a daily Excel table.',
          )}
        </p>
        <details className={styles.full}>
          <summary>Read the full request</summary>
          <blockquote>
            {tracePrompt().map(({ text, rules }) =>
              rules.length ? (
                <span key={text}>
                  <mark>{text}</mark>
                  <span className={styles.links}>
                    {rules.map((id) => (
                      <RuleLink key={id} id={id} className={styles.link}>
                        <span className="sr-only">Rule </span>
                        {id}
                        <span className="sr-only"> {ruleById(id).label}</span>
                      </RuleLink>
                    ))}
                  </span>
                </span>
              ) : (
                text
              ),
            )}
          </blockquote>
          <p className={styles.note}>Each highlighted phrase links to the rules that check it.</p>
        </details>
      </div>
    </div>
  )
}
