import { formatPoints, isPenalty, RULES, TOTALS } from '../../domain/rubric.ts'
import { fileName } from '../../exports/download.ts'
import { useLanguage } from '../../i18n/language.tsx'
import { homeFrom } from '../../i18n/locale.ts'
import { Button, LinkButton } from '../../ui/Button.tsx'
import { Track } from '../track/Track.tsx'
import styles from './Sheet.module.css'

const heaviest = Math.max(...RULES.map((rule) => Math.abs(rule.weight)))

/** The finished rubric on one page, for printing and for the 2400 × 1600 image. */
export default function Sheet() {
  const { locale, text } = useLanguage()
  const { sheet, basis, rules, compare } = text
  const image = fileName('5k-rubric-sheet-2400x1600', 'png', locale)
  return (
    <main className={styles.desk}>
      <nav className={styles.toolbar} aria-label={sheet.actions}>
        <LinkButton href="./#compare">{sheet.back}</LinkButton>
        <LinkButton href={`${homeFrom(locale)}${image}`} download={image}>
          {sheet.png}
        </LinkButton>
        <Button onClick={() => window.print()}>{compare.print}</Button>
      </nav>

      {/* Scrolls sideways on narrow screens, so it needs to be reachable by keyboard. */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <div className={styles.scroller} role="region" aria-label={sheet.region} tabIndex={0}>
        <div className={styles.frame}>
          <article id="sheet" className={styles.sheet}>
            <header className={`dark ${styles.head}`}>
              <Track className={styles.track} />
              <p>{sheet.label}</p>
              <h1>{sheet.title}</h1>
              <p>{sheet.intro}</p>
            </header>
            <table className={styles.rules}>
              <thead>
                <tr>
                  <th scope="col">{sheet.number}</th>
                  <th scope="col">{sheet.check}</th>
                  <th scope="col">{sheet.rule}</th>
                  <th scope="col">{sheet.basis}</th>
                  <th scope="col" colSpan={2}>
                    {sheet.points}
                  </th>
                </tr>
              </thead>
              <tbody>
                {RULES.map((rule) => (
                  <tr key={rule.id} data-penalty={isPenalty(rule) || undefined}>
                    <td className="id">{rule.id}</td>
                    <th scope="row">{rules[rule.id].label}</th>
                    <td>{rules[rule.id].rule}</td>
                    <td data-basis={rule.basis}>{basis[rule.basis]}</td>
                    <td className={styles.scale} aria-hidden="true">
                      <span style={{ width: `${(Math.abs(rule.weight) / heaviest) * 100}%` }} />
                    </td>
                    <td className="figures">{formatPoints(rule.weight)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <footer className={`dark ${styles.foot}`}>
              <dl>
                <div>
                  <dt>{basis.Prompt}</dt>
                  <dd>{compare.promptText}</dd>
                </div>
                <div>
                  <dt>{basis.Judgment}</dt>
                  <dd>{sheet.judgmentText}</dd>
                </div>
              </dl>
              <p>
                <span>{sheet.maximum}</span> <b>{sheet.total(TOTALS.available)}</b>
              </p>
            </footer>
          </article>
        </div>
      </div>
    </main>
  )
}
