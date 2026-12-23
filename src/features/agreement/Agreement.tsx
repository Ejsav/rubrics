import { useState } from 'react'
import { type Agreement as Result, analyse } from '../../domain/agreement.ts'
import { formatPoints, isRuleId, type RuleId, RULES } from '../../domain/rubric.ts'
import { simulatedReviews } from '../../domain/sample.ts'
import { download, fileName } from '../../exports/download.ts'
import { agreementReport } from '../../exports/report.ts'
import { useLanguage, useText } from '../../i18n/language.tsx'
import { bold } from '../../i18n/rich.tsx'
import { type Entries, entryFor, type Reviews, type Slot, tally, toReview } from '../../state/reviews.ts'
import { Button } from '../../ui/Button.tsx'
import { RuleLink } from '../../ui/RuleLink.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import { StepHead } from '../../ui/StepHead.tsx'
import styles from './Agreement.module.css'
import { OutcomeStrip } from './OutcomeStrip.tsx'
import { PairFigure } from './PairFigure.tsx'

type Source = 'yours' | 'simulated'

/** Compares two reviews on the rules both have decided. The simulated pair never mixes with real edits. */
export function Agreement({ reviews }: { reviews: Reviews }) {
  const { agreement, sampleNotes } = useText()
  const [source, setSource] = useState<Source>('yours')
  const simulated = source === 'simulated'
  const { A: a, B: b } = simulated ? simulatedReviews(sampleNotes) : reviews
  const result = analyse(RULES, toReview(a), toReview(b))

  return (
    <section id="agreement" className={`dark no-print ${styles.agreement}`} aria-labelledby="agreement-title">
      <div className="wrap">
        <StepHead step="agreement" title={agreement.title} line={agreement.line} figure={<PairFigure />} />

        <div className={`paper ${styles.panel}`} data-simulated={simulated || undefined}>
          <Segmented
            legend={agreement.source}
            className={styles.source}
            options={[
              { value: 'yours', label: agreement.yours },
              { value: 'simulated', label: agreement.simulated },
            ]}
            value={source}
            onChange={setSource}
          />
          {simulated && <p className={styles.notice}>{bold(agreement.notice)}</p>}
          {result.fraction === null ? (
            <Nothing a={a} b={b} onShowSample={() => setSource('simulated')} />
          ) : (
            <Findings key={source} a={a} b={b} result={result} simulated={simulated} />
          )}
        </div>
      </div>
    </section>
  )
}

function Nothing({ a, b, onShowSample }: { a: Entries; b: Entries; onShowSample: () => void }) {
  const { agreement, decisions } = useText()
  return (
    <div className={styles.nothing}>
      <h3>{agreement.none}</h3>
      <p>{agreement.noneText(decisions(tally(a).decisions), decisions(tally(b).decisions))}</p>
      <Button look="solid" onClick={onShowSample}>
        {agreement.seeSample}
      </Button>
    </div>
  )
}

type FindingsProps = { a: Entries; b: Entries; result: Result; simulated: boolean }

function Findings({ a, b, result, simulated }: FindingsProps) {
  const { locale, text } = useLanguage()
  const { agreement, rules, lessons } = text
  const { shared, agreed, differences, gap } = result
  return (
    <>
      <div className={styles.overview}>
        <div>
          <p className={`${styles.fraction} display-figures`} data-testid="agreement">
            {bold(agreement.fraction(agreed, shared))}
          </p>
          <p>{agreement.match(Math.round((agreed / shared) * 100))}</p>
          <p className={styles.gap}>{gap === 0 ? agreement.noGap : agreement.gap(Math.abs(gap), gap < 0)}</p>
        </div>
        <OutcomeStrip a={a} b={b} disputed={differences.map(({ id }) => id)} />
      </div>

      {differences.length === 0 ? (
        <p className={styles.match}>{agreement.allMatch}</p>
      ) : (
        <ol className={styles.differences} aria-label={agreement.list}>
          {differences.map(({ id, delta }) => {
            if (!isRuleId(id)) return null
            const lesson = simulated ? lessons[id] : undefined
            return (
              <li key={id}>
                <header>
                  <h3>
                    <span className="id">{id}</span> <RuleLink id={id}>{rules[id].label}</RuleLink>
                  </h3>
                  <p>{rules[id].rule}</p>
                </header>
                <Side slot="A" entries={a} id={id} />
                <Side slot="B" entries={b} id={id} />
                <p className={`${styles.impact} figures`}>{bold(agreement.impact(formatPoints(delta)))}</p>
                {lesson && <p className={styles.lesson}>{lesson}</p>}
              </li>
            )
          })}
        </ol>
      )}

      <Numbers result={result} />
      <Button
        onClick={() =>
          download(
            fileName(simulated ? '5k-agreement-simulated' : '5k-agreement', 'md', locale),
            agreementReport(a, b, simulated, text),
            'text/markdown',
          )
        }
      >
        {agreement.report}
      </Button>
    </>
  )
}

function Side({ slot, entries, id }: { slot: Slot; entries: Entries; id: RuleId }) {
  const { agreement, review, status: labels } = useText()
  const { status, note } = entryFor(entries, id)
  return (
    <div className={styles.side} data-pass={status === 'met' || status === 'clear' || undefined}>
      <p>
        <span>{review.name(slot)}</span> <b>{labels[status]}</b>
      </p>
      {note.trim() ? <blockquote>{note}</blockquote> : <p className={styles.none}>{agreement.noEvidence}</p>}
    </div>
  )
}

/** The outcome table and kappa. Useful to some readers, so it is one tap away for everyone else. */
function Numbers({ result: { outcomes, kappa, shared } }: { result: Result }) {
  const { agreement, decimal } = useText()
  return (
    <details className={styles.numbers}>
      <summary className="reveal">{agreement.more}</summary>
      <div className={styles.stats}>
        <table>
          <caption>{agreement.outcomes}</caption>
          <thead>
            <tr>
              <td />
              <th scope="col">{agreement.outcomePass('B')}</th>
              <th scope="col">{agreement.outcomeFail('B')}</th>
            </tr>
          </thead>
          <tbody className="figures">
            <tr>
              <th scope="row">{agreement.outcomePass('A')}</th>
              <td data-match>{outcomes.bothPass}</td>
              <td>{outcomes.onlyA}</td>
            </tr>
            <tr>
              <th scope="row">{agreement.outcomeFail('A')}</th>
              <td>{outcomes.onlyB}</td>
              <td data-match>{outcomes.neither}</td>
            </tr>
          </tbody>
        </table>
        <div className={styles.kappa}>
          <h3>
            <span>{agreement.kappa}</span> <span className="figures">{kappa === null ? agreement.undefined : decimal(kappa)}</span>
          </h3>
          <p>{kappa === null ? agreement.noKappa : agreement.kappaText}</p>
          <p>{agreement.kappaLimit(shared)}</p>
        </div>
      </div>
    </details>
  )
}
