import { type Dispatch, Fragment } from 'react'
import { LIVE_RULES } from '../../domain/explain.ts'
import { type Criterion, formatPoints, isPenalty, RULES } from '../../domain/rubric.ts'
import { splitAround } from '../../domain/trace.ts'
import { useText } from '../../i18n/language.tsx'
import { type Comparison, type ComparisonAction, isShown } from '../../state/comparison.ts'
import { Button } from '../../ui/Button.tsx'
import { Icon } from '../../ui/Icon.tsx'
import { ruleAnchor } from '../../ui/RuleLink.tsx'
import styles from './RuleTable.module.css'

type Props = { comparison: Comparison; dispatch: Dispatch<ComparisonAction> }

/**
 * Every row and column is always in the document. The view and filter only hide them,
 * which lets the print stylesheet bring all 14 rows back. The roles repeat what the
 * elements already mean, because browsers drop table semantics when CSS changes `display`.
 */
export function RuleTable({ comparison, dispatch }: Props) {
  const { compare } = useText()
  const { view, open } = comparison
  const shown = RULES.filter((rule) => isShown(comparison, rule))

  return (
    <table role="table" className={styles.table} data-view={view}>
      <caption className="sr-only">{compare.caption}</caption>
      <thead role="rowgroup">
        <tr role="row">
          <th role="columnheader" scope="col" className={styles.index}>
            {compare.check}
          </th>
          <th role="columnheader" scope="col" className={styles.draft}>
            {compare.draft}
          </th>
          <th role="columnheader" scope="col" className={styles.gap}>
            {compare.left}
          </th>
          <th role="columnheader" scope="col" className={styles.revised}>
            {compare.revised}
          </th>
          <th role="columnheader" scope="col" className={styles.points}>
            {compare.points}
          </th>
          <th role="columnheader" scope="col" className={styles.why}>
            {compare.why}
          </th>
          <th role="columnheader" scope="col" className={styles.toggle}>
            <span className="sr-only">{compare.details}</span>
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
              <p>{compare.noPenalties}</p>
              <Button onClick={() => dispatch({ type: 'view', view: 'both' })}>{compare.sideBySide}</Button>
            </td>
          </tr>
        )}
      </tbody>
    </table>
  )
}

type RowProps = { rule: Criterion; hidden: boolean; alternate: boolean; isOpen: boolean; onToggle: () => void }

function RuleRow({ rule, hidden, alternate, isOpen, onToggle }: RowProps) {
  const { compare, rules, basis } = useText()
  const { label, plain, draft, rule: revised, rationale, vague, test, gap } = rules[rule.id]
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
        <span className={styles.icon}>
          <Icon name={rule.id} size={24} />
        </span>
        <span className={styles.name}>
          <span className="id">{rule.id}</span> <span className={styles.label}>{label}</span>
        </span>{' '}
        <span className={styles.plain}>{plain}</span>
      </th>
      <td role="cell" className={styles.draft}>
        <CellName>{compare.draft}</CellName>
        {draft === null ? <b>{compare.added}</b> : <Highlighted text={draft} phrase={vague ?? ''} />}
      </td>
      <td role="cell" className={styles.gap}>
        <CellName>{compare.left}</CellName>
        <span>{gap}</span>
      </td>
      <td role="cell" className={styles.revised}>
        <CellName>{compare.revised}</CellName>
        <Highlighted text={revised} phrase={test} />
      </td>
      <td role="cell" className={styles.points}>
        <b className="figures">{formatPoints(rule.weight)}</b>{' '}
        <span data-basis={rule.basis}>{basis[rule.basis]}</span>
      </td>
      <td role="cell" className={styles.why}>
        {rationale}
      </td>
      <td role="cell" className={styles.toggle}>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={`${ruleAnchor(rule.id)}-details`}
          aria-label={compare.detailsFor(rule.id)}
          onClick={onToggle}
        >
          <span className={styles.toggleText}>{compare.details}</span>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M2 8h12" />
            <path d="M8 2v12" className={styles.upright} />
          </svg>
        </button>
      </td>
    </tr>
  )
}

/** Underlines the words a rule turns on: the loose ones in the draft, the testable ones in the revision. */
function Highlighted({ text, phrase }: { text: string; phrase: string }) {
  const [before, match, after] = splitAround(text, phrase)
  return (
    <>
      {before && <span>{before}</span>}
      <mark>{match}</mark>
      {after && <span>{after}</span>}
    </>
  )
}

/** Column names for the stacked layout. Assistive technology already gets them from the header row. */
const CellName = ({ children }: { children: string }) => (
  <span className={styles.cellName} aria-hidden="true">
    {children}
  </span>
)

function Details({ rule }: { rule: Criterion }) {
  const { compare, rules, category, quoted } = useText()
  const { rationale, quote, gap, evidence, beyond } = rules[rule.id]
  const isLive = LIVE_RULES.some((id) => id === rule.id)
  return (
    <>
      <dl className={styles.facts}>
        <div>
          <dt>{compare.why}</dt>
          <dd>{rationale}</dd>
        </div>
        <div>
          <dt>{compare.requestSaid}</dt>
          <dd>{quoted(quote)}</dd>
        </div>
        <div className={styles.gapFact}>
          <dt>{rule.draft === null ? compare.draftMissed : compare.draftLeft}</dt>
          <dd>{gap}</dd>
        </div>
        <div>
          <dt>{compare.evidence}</dt>
          <dd>{evidence}</dd>
        </div>
        {beyond && (
          <div>
            <dt>{compare.beyond}</dt>
            <dd>{beyond}</dd>
          </div>
        )}
      </dl>
      <p className={styles.foot}>
        <span>{compare.category(category[rule.category])}</span>
        {isLive && <a href="#bench">{compare.test}</a>}
        <a href={`#review-${rule.id}`}>{compare.score}</a>
      </p>
    </>
  )
}
