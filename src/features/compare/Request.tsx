import { tracePrompt } from '../../domain/trace.ts'
import { useLanguage } from '../../i18n/language.tsx'
import { en } from '../../i18n/en.ts'
import { RuleLink } from '../../ui/RuleLink.tsx'
import styles from './Request.module.css'

/** The runner's message in brief, with the full text and its links to the rules one tap away. */
export function Request() {
  const { text } = useLanguage()
  const { compare, rules, prompt, translated } = text
  return (
    <div className={`no-print ${styles.request}`}>
      <h3>{compare.request}</h3>
      <p>{compare.summary}</p>
      <details className={styles.full}>
        <summary className="reveal">{compare.readRequest}</summary>
        <blockquote>
          {tracePrompt(prompt, (id) => rules[id].quote).map((part) =>
            part.rules.length ? (
              <span key={part.text}>
                <mark>{part.text}</mark>
                <span className={styles.links}>
                  {part.rules.map((id) => (
                    <RuleLink key={id} id={id} className={styles.link} aria-label={compare.linkRule(id, rules[id].label)}>
                      {id}
                    </RuleLink>
                  ))}
                </span>
              </span>
            ) : (
              <span key={part.text}>{part.text}</span>
            ),
          )}
        </blockquote>
        <p className={styles.note}>{compare.requestNote}</p>
        {translated && (
          <div className={styles.original}>
            <p>{translated.note}</p>
            <details>
              <summary className="reveal">{translated.show}</summary>
              <blockquote lang="en">{en.prompt}</blockquote>
            </details>
          </div>
        )}
      </details>
    </div>
  )
}
