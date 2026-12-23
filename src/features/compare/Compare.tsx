import { type Dispatch, useEffect } from 'react'
import { FILTERS, RULES, TOTALS } from '../../domain/rubric.ts'
import { useText } from '../../i18n/language.tsx'
import { type Comparison, type ComparisonAction, isShown, VIEWS } from '../../state/comparison.ts'
import { useAnnounce } from '../../ui/announcer.tsx'
import { Button } from '../../ui/Button.tsx'
import { ruleAnchor } from '../../ui/RuleLink.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import { StepHead } from '../../ui/StepHead.tsx'
import styles from './Compare.module.css'
import { Downloads } from './Downloads.tsx'
import { Request } from './Request.tsx'
import { RuleTable } from './RuleTable.tsx'
import { WeeksFigure } from './WeeksFigure.tsx'

type Props = { comparison: Comparison; dispatch: Dispatch<ComparisonAction> }

export function Compare({ comparison, dispatch }: Props) {
  const text = useText()
  const { compare } = text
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
    <section id="compare" className={`dark ${styles.compare}`} aria-labelledby="compare-title">
      <div className="wrap">
        <StepHead step="compare" title={compare.title} line={compare.line} more={compare.more} figure={<WeeksFigure />} />

        <div className={`paper ${styles.document}`}>
          <Request />

          <div className={styles.tools}>
            <Segmented
              legend={compare.view}
              className={styles.views}
              options={VIEWS.map((id) => ({ value: id, label: compare.views[id] }))}
              value={view}
              onChange={(next) => {
                dispatch({ type: 'view', view: next })
                announce(compare.announceShowing(count({ view: next, filter }), TOTALS.rules))
              }}
            />
            <Segmented
              legend={compare.show}
              look="chips"
              options={FILTERS.map(({ id, test }) => ({
                value: id,
                label: (
                  <>
                    <span>{compare.filters[id]}</span> <span className="figures">{RULES.filter(test).length}</span>
                  </>
                ),
              }))}
              value={filter}
              onChange={(next) => {
                dispatch({ type: 'filter', filter: next })
                announce(compare.announceShowing(count({ view, filter: next }), TOTALS.rules))
              }}
            />
            <p className={styles.count}>
              <span data-testid="rule-count">{compare.showing(shown.length, TOTALS.rules)}</span>
              <Button
                look="quiet"
                disabled={shown.length === 0}
                onClick={() => dispatch({ type: 'open', ids: allOpen ? [] : shown.map((rule) => rule.id) })}
              >
                {allOpen ? compare.closeAll : compare.openAll}
              </Button>
            </p>
          </div>

          <RuleTable comparison={comparison} dispatch={dispatch} />

          <dl className={styles.scoring}>
            <div>
              <dt>{compare.scoring}</dt>
              <dd>{compare.scoringText}</dd>
            </div>
            <div>
              <dt>{text.basis.Prompt}</dt>
              <dd>{compare.promptText}</dd>
            </div>
            <div>
              <dt>{text.basis.Judgment}</dt>
              <dd>{compare.judgmentText}</dd>
            </div>
          </dl>
        </div>

        <Downloads print className={styles.downloads} />
      </div>
    </section>
  )
}
