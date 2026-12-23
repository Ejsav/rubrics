import { type Dispatch, Fragment } from 'react'
import { LIVE_RULES } from '../../domain/explain.ts'
import { type Criterion, formatPoints, isPenalty, RULES } from '../../domain/rubric.ts'
import { splitAround, traceFor } from '../../domain/trace.ts'
import { type Comparison, type ComparisonAction, isShown } from '../../state/comparison.ts'
import { Button } from '../../ui/Button.tsx'
import { ruleAnchor } from '../../ui/RuleLink.tsx'
import { tie } from '../../ui/text.ts'
import styles from './RuleTable.module.css'

type Props = { comparison: Comparison; dispatch: Dispatch<ComparisonAction> }

/**
 * Every row and column is always in the document. The view and filter only hide them,
 * which lets the print stylesheet bring all 14 rows back. The roles repeat what the
 * elements already mean, because browsers drop table semantics when CSS changes `display`.
 */
export function RuleTable({ comparison, dispatch }: Props) {
  const { view, open } = comparison
  const shown = RULES.filter((rule) => isShown(comparison, rule))

  return (
    <table role="table" className={styles.table} data-view={view}>
      <caption className="sr-only">
        The AI-generated draft next to the revised criteria. Each row has a button that opens its details.
      </caption>
      <thead role="rowgroup">
        <tr role="row">
          <th role="columnheader" scope="col" className={styles.index}>
            Check
          </th>
          <th role="columnheader" scope="col" className={styles.draft}>
            AI-generated draft
          </th>
          <th role="columnheader" scope="col" className={styles.gap}>
            What it left open
          </th>
          <th role="columnheader" scope="col" className={styles.revised}>
            Revised criterion
          </th>
          <th role="columnheader" scope="col" className={styles.points}>
            Points
          </th>
          <th role="columnheader" scope="col" className={styles.why}>
            Why it matters
          </th>
          <th role="columnheader" scope="col" className={styles.toggle}>
            <span className="sr-only">Details</span>
          </th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        {RULES.map((rule) => {
          const position = shown.indexOf(rule)
          const isOpen = open.includes(rule.id)
          return (
            <Fragment key={rule.id}>
              <RuleRow
                rule={rule}
                hidden={position < 0}
                alternate={position % 2 === 1}
                isOpen={isOpen}
                onToggle={() => dispatch({ type: 'toggle', id: rule.id })}
              />
              <tr
                role="row"
                id={`${ruleAnchor(rule.id)}-details`}
                className={styles.details}
                hidden={position < 0 || !isOpen}
                data-penalty={isPenalty(rule) || undefined}
              >
                <td role="cell">
                  <Details rule={rule} />
                </td>
              </tr>
            </Fragment>
          )
        })}
        {shown.length === 0 && (
          <tr role="row" className={styles.empty}>
            <td role="cell">
              <p>The AI draft had no penalties. Both were added in the revision.</p>
              <Button onClick={() => dispatch({ type: 'view', view: 'both' })}>Show them side by side</Button>
            </td>
          </tr>
        )}
      </tbody>
    </table>
  )
}

type RowProps = { rule: Criterion; hidden: boolean; alternate: boolean; isOpen: boolean; onToggle: () => void }

function RuleRow({ rule, hidden, alternate, isOpen, onToggle }: RowProps) {
  const { test, gap } = traceFor(rule.id)
  const [before, match, after] = splitAround(rule.rule, test)
  return (
    <tr
      role="row"
      id={ruleAnchor(rule.id)}
      className={styles.row}
      hidden={hidden}
      data-alternate={alternate || undefined}
      data-penalty={isPenalty(rule) || undefined}
      data-open={isOpen || undefined}
    >
      <th role="rowheader" scope="row" className={styles.index}>
        <span className="id">{rule.id}</span> <span className={styles.label}>{rule.label}</span>
      </th>
      <td role="cell" className={styles.draft}>
        <CellName>AI-generated draft</CellName>
        {rule.draft ?? <b>Added in the revision</b>}
      </td>
      <td role="cell" className={styles.gap}>
        <CellName>What it left open</CellName>
        {gap}
      </td>
      <td role="cell" className={styles.revised}>
        <CellName>Revised criterion</CellName>
        {tie(before)}
        <mark>{tie(match)}</mark>
        {tie(after)}
      </td>
      <td role="cell" className={styles.points}>
        <b className="figures">{formatPoints(rule.weight)}</b>{' '}
        <span data-basis={rule.basis}>{rule.basis}</span>
      </td>
      <td role="cell" className={styles.why}>
        {rule.rationale}
      </td>
      <td role="cell" className={styles.toggle}>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={`${ruleAnchor(rule.id)}-details`}
          onClick={onToggle}
        >
          <span className={styles.toggleText}>
            Details<span className="sr-only"> for rule {rule.id}</span>
          </span>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M2 8h12" />
            <path d="M8 2v12" className={styles.upright} />
          </svg>
        </button>
      </td>
    </tr>
  )
}

/** Column names for the stacked layout. Assistive technology already gets them from the header row. */
const CellName = ({ children }: { children: string }) => (
  <span className={styles.cellName} aria-hidden="true">
    {children}
  </span>
)

function Details({ rule }: { rule: Criterion }) {
  const { quote, gap, evidence, beyond } = traceFor(rule.id)
  const isLive = LIVE_RULES.some((id) => id === rule.id)
  return (
    <>
      <dl className={styles.facts}>
        <div className={styles.whyFact}>
          <dt>Why it matters</dt>
          <dd>{rule.rationale}</dd>
        </div>
        <div>
          <dt>The request said</dt>
          <dd>“{tie(quote)}”</dd>
        </div>
        <div className={styles.gapFact}>
          <dt>{rule.draft === null ? 'What the draft missed' : 'What the draft left open'}</dt>
          <dd>{tie(gap)}</dd>
        </div>
        <div>
          <dt>Evidence to point to</dt>
          <dd>{tie(evidence)}</dd>
        </div>
        {beyond && (
          <div>
            <dt>Where my judgment comes in</dt>
            <dd>{tie(beyond)}</dd>
          </div>
        )}
      </dl>
      <p className={styles.foot}>
        <span>Category: {rule.category}</span>
        {isLive && <a href="#bench">Test it on the timeline</a>}
        <a href={`#review-${rule.id}`}>Score it in a review</a>
      </p>
    </>
  )
}
