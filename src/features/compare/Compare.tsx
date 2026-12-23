import { type Dispatch, useEffect } from 'react'
import { FILTERS, RULES, TOTALS } from '../../domain/rubric.ts'
import { rubricCsv } from '../../exports/csv.ts'
import { download } from '../../exports/download.ts'
import { type Comparison, type ComparisonAction, isShown, VIEWS } from '../../state/comparison.ts'
import { useAnnounce } from '../../ui/announcer.tsx'
import { Button, LinkButton } from '../../ui/Button.tsx'
import { ruleAnchor } from '../../ui/RuleLink.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import styles from './Compare.module.css'
import { Request } from './Request.tsx'
import { RuleTable } from './RuleTable.tsx'

type Props = { comparison: Comparison; dispatch: Dispatch<ComparisonAction> }

export function Compare({ comparison, dispatch }: Props) {
  const { view, filter, open, target } = comparison
  const announce = useAnnounce()
  const count = (state: Pick<Comparison, 'view' | 'filter'>) => RULES.filter((rule) => isShown(state, rule)).length
  const shown = RULES.filter((rule) => isShown(comparison, rule))
  const allOpen = shown.length > 0 && shown.every((rule) => open.includes(rule.id))

  // Follow a link to a rule once its row is on the page.
  useEffect(() => {
    if (!target) return
    const row = document.getElementById(ruleAnchor(target.id))
    row?.scrollIntoView({ block: 'start' })
    row?.querySelector('button')?.focus({ preventScroll: true })
  }, [target])

  return (
    <section id="compare" className={styles.compare} aria-labelledby="compare-title">
      <div className="wrap">
        <header className={styles.intro}>
          <p className="eyebrow">Before and after</p>
          <h2 id="compare-title">Rewriting an AI rubric for a 5K plan</h2>
          <p>I turned a draft checklist into scoring rules that two reviewers can apply to the same training plan.</p>
        </header>

        <Request />

        <div className={styles.tools}>
          <Segmented
            legend="Comparison view"
            options={VIEWS.map(({ id, label }) => ({ value: id, label }))}
            value={view}
            onChange={(next) => {
              dispatch({ type: 'view', view: next })
              announce(`Showing ${count({ view: next, filter })} of ${TOTALS.rules} rules.`)
            }}
          />
          <div className={styles.downloads}>
            <Button onClick={() => download('5k-rubric.csv', rubricCsv(RULES), 'text/csv')}>Rubric CSV</Button>
            <Button onClick={() => window.print()}>Print or save PDF</Button>
            <LinkButton href="?view=sheet" target="_blank">
              One-page sheet<span className="sr-only">, opens in a new tab</span>
            </LinkButton>
          </div>
          <Segmented
            legend="Show"
            look="chips"
            options={FILTERS.map((item) => ({
              value: item.id,
              label: (
                <>
                  {item.label} <span className="figures">{RULES.filter(item.test).length}</span>
                </>
              ),
            }))}
            value={filter}
            onChange={(next) => {
              dispatch({ type: 'filter', filter: next })
              announce(`Showing ${count({ view, filter: next })} of ${TOTALS.rules} rules.`)
            }}
          />
          <p className={styles.count}>
            <span className="figures" data-testid="rule-count">
              Showing {shown.length} of {TOTALS.rules}
            </span>
            <Button
              look="quiet"
              disabled={shown.length === 0}
              onClick={() => dispatch({ type: 'open', ids: allOpen ? [] : shown.map((rule) => rule.id) })}
            >
              {allOpen ? 'Close all details' : 'Open all details'}
            </Button>
          </p>
        </div>

        <RuleTable comparison={comparison} dispatch={dispatch} />

        <dl className={`dark ${styles.scoring}`}>
          <div>
            <dt>Scoring</dt>
            <dd>
              Award each positive weight once when verified. Apply each penalty at most once. The AI draft had no weights, so it
              has no score.
            </dd>
          </div>
          <div>
            <dt>Prompt</dt>
            <dd>A requirement the runner stated.</dd>
          </div>
          <div>
            <dt>Judgment</dt>
            <dd>
              A scoring choice I made to interpret the request. These thresholds go further than the runner did, and the details
              of each one say how.
            </dd>
          </div>
        </dl>
      </div>
    </section>
  )
}
