import { useState } from 'react'
import { type Agreement as Result, analyse } from '../../domain/agreement.ts'
import { formatPoints, ruleById, RULES } from '../../domain/rubric.ts'
import { LESSONS, SIMULATED } from '../../domain/sample.ts'
import { plural } from '../../domain/time.ts'
import { download } from '../../exports/download.ts'
import { agreementReport } from '../../exports/report.ts'
import { type Entries, entryFor, type Reviews, type Slot, STATUS_LABELS, tally, toReview } from '../../state/reviews.ts'
import { Button } from '../../ui/Button.tsx'
import { RuleLink } from '../../ui/RuleLink.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import { tie } from '../../ui/text.ts'
import styles from './Agreement.module.css'
import { OutcomeStrip } from './OutcomeStrip.tsx'

type Source = 'yours' | 'simulated'

/** Compares two reviews on the rules both have decided. The simulated pair never mixes with real edits. */
export function Agreement({ reviews }: { reviews: Reviews }) {
  const [source, setSource] = useState<Source>('yours')
  const simulated = source === 'simulated'
  const { A: a, B: b } = simulated ? SIMULATED : reviews
  const result = analyse(RULES, toReview(a), toReview(b))

  return (
    <section id="agreement" className={styles.agreement} aria-labelledby="agreement-title">
      <header className={styles.head}>
        <h3 id="agreement-title">Where two reviews disagree</h3>
        <Segmented
          legend="Reviews to compare"
          options={[
            { value: 'yours', label: 'Your reviews' },
            { value: 'simulated', label: 'Simulated example' },
          ]}
          value={source}
          onChange={setSource}
        />
      </header>

      <div className={styles.panel} data-simulated={simulated || undefined}>
        {simulated && (
          <p className={styles.notice}>
            <b>Simulated.</b> These two reviews are made up to show how a disagreement looks. They are not real reviewers, and your
            own reviews are untouched.
          </p>
        )}
        {result.fraction === null ? (
          <Nothing a={a} b={b} onShowSample={() => setSource('simulated')} />
        ) : (
          <Findings a={a} b={b} result={result} simulated={simulated} />
        )}
      </div>
    </section>
  )
}

function Nothing({ a, b, onShowSample }: { a: Entries; b: Entries; onShowSample: () => void }) {
  return (
    <div className={styles.nothing}>
      <h4>No shared decisions yet</h4>
      <p>
        Review A has {plural(tally(a).decisions, 'decision')} and review B has {plural(tally(b).decisions, 'decision')}. The
        comparison starts once both have decided the same rule. Working with someone else? Load their downloaded review into
        slot B.
      </p>
      <Button onClick={onShowSample}>See a simulated example</Button>
    </div>
  )
}

type FindingsProps = { a: Entries; b: Entries; result: Result; simulated: boolean }

function Findings({ a, b, result, simulated }: FindingsProps) {
  const { shared, agreed, differences, outcomes, kappa, gap } = result
  return (
    <>
      <div className={styles.overview}>
        <div>
          <p className={`${styles.fraction} display-figures`} data-testid="agreement">
            <b>{agreed}</b> of {shared}
          </p>
          <p>shared decisions match, or {Math.round((agreed / shared) * 100)}%.</p>
          <p className={styles.gap}>
            {gap === 0
              ? 'Both reviews give these rules the same total.'
              : `Review B scores these rules ${Math.abs(gap)} points ${gap < 0 ? 'lower' : 'higher'}.`}
          </p>
        </div>
        <OutcomeStrip a={a} b={b} disputed={differences.map(({ id }) => id)} />
      </div>

      {differences.length === 0 ? (
        <p className={styles.match}>Every shared decision matches.</p>
      ) : (
        <ol className={styles.differences} aria-label="Disagreements">
          {differences.map(({ id, delta }) => {
            const rule = ruleById(id)
            const lesson = simulated ? LESSONS[id] : undefined
            return (
              <li key={id}>
                <header>
                  <h4>
                    <span className="id">{id}</span> <RuleLink id={id}>{rule.label}</RuleLink>
                  </h4>
                  <p>{tie(rule.rule)}</p>
                </header>
                <Side slot="A" entries={a} id={id} />
                <Side slot="B" entries={b} id={id} />
                <p className={styles.impact}>
                  <b className="display-figures">{formatPoints(delta)}</b> points, B minus A
                </p>
                {lesson && <p className={styles.lesson}>{tie(lesson)}</p>}
              </li>
            )
          })}
        </ol>
      )}

      <div className={styles.stats}>
        <table>
          <caption>Shared decisions by outcome</caption>
          <thead>
            <tr>
              <td />
              <th scope="col">B: met or clear</th>
              <th scope="col">B: missed or triggered</th>
            </tr>
          </thead>
          <tbody className="figures">
            <tr>
              <th scope="row">A: met or clear</th>
              <td data-match>{outcomes.bothPass}</td>
              <td>{outcomes.onlyA}</td>
            </tr>
            <tr>
              <th scope="row">A: missed or triggered</th>
              <td>{outcomes.onlyB}</td>
              <td data-match>{outcomes.neither}</td>
            </tr>
          </tbody>
        </table>
        <div className={styles.kappa}>
          <h4>
            Cohen’s kappa <span className="figures">{kappa === null ? 'undefined' : formatKappa(kappa)}</span>
          </h4>
          <p>
            {kappa === null
              ? 'Both reviews put every shared rule on the same side, so there is no chance agreement left to correct for.'
              : 'Kappa removes the agreement two reviewers would reach by chance: 1 is perfect and 0 is no better than chance. It drops when most rules pass, because chance already explains most of the matches.'}{' '}
            With {plural(shared, 'shared decision')}, read it as a description of this pair. It does not measure how reliable a
            reviewer is.
          </p>
          <Button
            onClick={() =>
              download(simulated ? '5k-agreement-simulated.md' : '5k-agreement.md', agreementReport(a, b, { simulated }), 'text/markdown')
            }
          >
            Download agreement report
          </Button>
        </div>
      </div>
    </>
  )
}

const formatKappa = (kappa: number) => (kappa < 0 ? `−${Math.abs(kappa).toFixed(2)}` : kappa.toFixed(2))

function Side({ slot, entries, id }: { slot: Slot; entries: Entries; id: string }) {
  const { status, note } = entryFor(entries, id)
  return (
    <div className={styles.side} data-pass={status === 'met' || status === 'clear' || undefined}>
      <p>
        Review {slot}: <b>{STATUS_LABELS[status]}</b>
      </p>
      {note.trim() ? <blockquote>{note}</blockquote> : <p className={styles.none}>No evidence noted</p>}
    </div>
  )
}
