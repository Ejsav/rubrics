import { formatPoints, isPenalty, RULES, TOTALS } from '../../domain/rubric.ts'
import { Button, LinkButton } from '../../ui/Button.tsx'
import { tie } from '../../ui/text.ts'
import { CORNER } from '../masthead/track.ts'
import { Track } from '../masthead/TrackCurve.tsx'
import styles from './Sheet.module.css'

const SHEET_IMAGE = `${import.meta.env.BASE_URL}5k-rubric-sheet-2400x1600.png`

const heaviest = Math.max(...RULES.map((rule) => Math.abs(rule.weight)))

/** The finished rubric on one page, for printing and for the 2400 × 1600 image. */
export default function Sheet() {
  return (
    <main className={styles.desk}>
      <nav className={styles.toolbar} aria-label="Sheet actions">
        <LinkButton href="./#compare">Back to the lab</LinkButton>
        <LinkButton href={SHEET_IMAGE} download>
          Download PNG, 2400 × 1600
        </LinkButton>
        <Button onClick={() => window.print()}>Print or save PDF</Button>
      </nav>

      {/* Scrolls sideways on narrow screens, so it needs to be reachable by keyboard. */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <div className={styles.scroller} role="region" aria-label="One-page rubric" tabIndex={0}>
        <div className={styles.frame}>
          <article id="sheet" className={styles.sheet}>
            <header className={`dark ${styles.head}`}>
              <Track shape={CORNER} progress={0.46} dot={11} className={styles.track} />
              <p>AI evaluation / Revised rubric</p>
              <h1>Beginner 5K training rubric</h1>
              <p>Score each row once. Award points for verified checks and subtract penalties only when triggered.</p>
            </header>
            <table className={styles.rules}>
              <thead>
                <tr>
                  <th scope="col">No.</th>
                  <th scope="col">Check</th>
                  <th scope="col">Scoring rule</th>
                  <th scope="col">Basis</th>
                  <th scope="col" colSpan={2}>
                    Points
                  </th>
                </tr>
              </thead>
              <tbody>
                {RULES.map((rule) => (
                  <tr key={rule.id} data-penalty={isPenalty(rule) || undefined}>
                    <td className="id">{rule.id}</td>
                    <th scope="row">{rule.label}</th>
                    <td>{tie(rule.rule)}</td>
                    <td data-basis={rule.basis}>{rule.basis}</td>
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
                  <dt>Prompt</dt>
                  <dd>A requirement the runner stated.</dd>
                </div>
                <div>
                  <dt>Judgment</dt>
                  <dd>A scoring choice I made to interpret the request.</dd>
                </div>
              </dl>
              <p>
                Maximum score <b>{TOTALS.available} points</b>
              </p>
            </footer>
          </article>
        </div>
      </div>
    </main>
  )
}
