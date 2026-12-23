import { explain, sessionSpan } from '../../domain/explain.ts'
import { TOTALS } from '../../domain/rubric.ts'
import { runScenario, STARTING_EXAMPLE } from '../../domain/scenario.ts'
import { SATURDAY } from '../../domain/time.ts'
import { useText } from '../../i18n/language.tsx'
import { StepHead } from '../../ui/StepHead.tsx'
import { Downloads } from '../compare/Downloads.tsx'
import { LanguageLinks } from '../header/LanguageMenu.tsx'
import styles from './Closing.module.css'
import { WholeRunFigure } from './WholeRunFigure.tsx'

const PAIR = [STARTING_EXAMPLE, { ...STARTING_EXAMPLE, day: SATURDAY }].map((example) => {
  const result = runScenario(example)
  return { example, conflict: explain(example, result).some((finding) => finding.active), net: result.score.net }
})

export function Closing() {
  const text = useText()
  const { learned } = text
  return (
    <section id="learned" className={`dark no-print ${styles.closing}`} aria-labelledby="learned-title">
      <div className="wrap">
        <StepHead step="learned" title={learned.title} line={learned.line} figure={<WholeRunFigure />} />
        <p className={styles.lesson}>{learned.lesson}</p>

        <div className={styles.columns}>
          <table className={styles.pair}>
            <caption>{learned.pair}</caption>
            <thead className="sr-only">
              <tr>
                <th scope="col">{learned.day}</th>
                <th scope="col">{learned.time}</th>
                <th scope="col">{learned.result}</th>
                <th scope="col">{learned.score}</th>
              </tr>
            </thead>
            <tbody>
              {PAIR.map(({ example, conflict, net }) => {
                const { from, to } = sessionSpan(example)
                return (
                  <tr key={example.day}>
                    <th scope="row">{text.day(example.day)}</th>
                    <td>{text.slot(from, to, example.day)}</td>
                    <td data-conflict={conflict || undefined}>{conflict ? learned.overlap : learned.fits}</td>
                    <td className="figures">{net}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>

          <div className={styles.method}>
            <h3>{learned.method}</h3>
            <p>{learned.methodText(TOTALS.available)}</p>
            <Downloads className={styles.downloads} />
          </div>
        </div>
      </div>
    </section>
  )
}

export function Footer() {
  const { learned, header } = useText()
  return (
    <footer className={`dark no-print ${styles.footer}`}>
      <div className="wrap">
        <p>{learned.by}</p>
        <nav aria-label={header.language}>
          <LanguageLinks />
        </nav>
        <a href="#lab">{learned.top}</a>
      </div>
    </footer>
  )
}
