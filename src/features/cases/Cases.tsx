import { useMemo } from 'react'
import { describeSlot, explain } from '../../domain/explain.ts'
import { formatPoints, ruleById, TOTALS } from '../../domain/rubric.ts'
import { type Example, PRESETS, runScenario, sameExample, toExample } from '../../domain/scenario.ts'
import { dayName, formatDuration } from '../../domain/time.ts'
import { Button } from '../../ui/Button.tsx'
import { tie } from '../../ui/text.ts'
import styles from './Cases.module.css'
import { SlotStrip } from './SlotStrip.tsx'

type Props = {
  /** The run in the lab right now, or null while it is invalid. */
  current: Example | null
  onLoad: (example: Example) => void
}

export function Cases({ current, onLoad }: Props) {
  const cases = useMemo(
    () =>
      PRESETS.map((preset) => {
        const example = toExample(preset)
        const result = runScenario(example)
        const lost = explain(example, result).filter((finding) => finding.active)
        return { id: preset.id, title: preset.title, example, net: result.score.net, lost }
      }),
    [],
  )

  return (
    <section id="cases" className={`no-print ${styles.cases}`} aria-labelledby="cases-title">
      <div className={`wrap ${styles.inner}`}>
        <header className={styles.intro}>
          <p className="eyebrow">Edge cases</p>
          <h2 id="cases-title">One extra minute can cost {ruleById('09').weight} points</h2>
          <p>
            These {PRESETS.length} runs sit on the lines where a rule flips. Your browser scores each one with the same rules.
            Load one to see it on the timeline.
          </p>
        </header>

        <div>
          <ul className={styles.key} aria-hidden="true">
            <li data-kind="run">Run</li>
            <li data-kind="work">Work hours</li>
            <li data-kind="night">Overnight</li>
            <li data-kind="conflict">Overlap</li>
          </ul>
          <ol className={styles.list}>
            {cases.map(({ id, title, example, net, lost }) => {
              const loaded = current !== null && sameExample(current, example)
              return (
                <li key={id} className={styles.row} data-loaded={loaded || undefined}>
                  <div className={styles.name}>
                    <h3>{tie(title)}</h3>
                    <p>
                      {dayName(example.day)}, {tie(describeSlot(example))}, {tie(formatDuration(example.minutes))}
                    </p>
                  </div>
                  <SlotStrip example={example} />
                  <ul className={styles.lost}>
                    {lost.length ? (
                      lost.map((finding) => (
                        <li key={finding.id}>
                          <span className="id">{finding.id}</span> {finding.label}{' '}
                          <b className="figures">{formatPoints(finding.weight > 0 ? -finding.weight : finding.points)}</b>
                        </li>
                      ))
                    ) : (
                      <li data-clear>No points lost</li>
                    )}
                  </ul>
                  <p className={`${styles.net} figures`} data-full={net === TOTALS.available || undefined}>
                    <span className="sr-only">Score </span>
                    {net}
                  </p>
                  <Button
                    className={styles.load}
                    aria-label={loaded ? `${title} is loaded` : `Load ${title}`}
                    aria-disabled={loaded}
                    onClick={() => onLoad(example)}
                  >
                    {loaded ? 'Loaded' : 'Load'}
                  </Button>
                </li>
              )
            })}
          </ol>
        </div>
      </div>
    </section>
  )
}
