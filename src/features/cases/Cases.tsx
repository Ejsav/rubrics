import { explain, sessionSpan } from '../../domain/explain.ts'
import { formatPoints, TOTALS } from '../../domain/rubric.ts'
import { type Example, PRESETS, runScenario, sameExample, toExample } from '../../domain/scenario.ts'
import { useText } from '../../i18n/language.tsx'
import { Button } from '../../ui/Button.tsx'
import styles from './Cases.module.css'
import { SlotStrip } from './SlotStrip.tsx'

type Props = {
  /** The run in the lab right now, or null while it is invalid. */
  current: Example | null
  onLoad: (example: Example) => void
}

const CASES = PRESETS.map((preset) => {
  const example = toExample(preset)
  const result = runScenario(example)
  const lost = explain(example, result).filter((finding) => finding.active)
  return { id: preset.id, example, net: result.score.net, lost }
})

export function Cases({ current, onLoad }: Props) {
  const text = useText()
  const { cases } = text
  return (
    <section aria-label={text.closer.cases.title(CASES.length)}>
      <p className={styles.intro}>{cases.intro(CASES.length)}</p>
      <ul className={styles.key} aria-hidden="true">
        <li data-kind="run">{cases.run}</li>
        <li data-kind="work">{cases.work}</li>
        <li data-kind="night">{cases.night}</li>
        <li data-kind="conflict">{cases.overlap}</li>
      </ul>
      <ol className={styles.list}>
        {CASES.map(({ id, example, net, lost }) => {
          const title = text.presets[id]
          const loaded = current !== null && sameExample(current, example)
          const { from, to } = sessionSpan(example)
          return (
            <li key={id} className={styles.row} data-loaded={loaded || undefined}>
              <div className={styles.name}>
                <h4>{title}</h4>
                <p>{cases.facts(text.day(example.day), text.slot(from, to, example.day), text.duration(example.minutes))}</p>
              </div>
              <SlotStrip example={example} />
              <ul className={styles.lost}>
                {lost.length ? (
                  lost.map((finding) => (
                    <li key={finding.id}>
                      <span className="id">{finding.id}</span> <span>{text.rules[finding.id].label}</span>{' '}
                      <b className="figures">{formatPoints(finding.weight > 0 ? -finding.weight : finding.points)}</b>
                    </li>
                  ))
                ) : (
                  <li data-clear>{cases.noneLost}</li>
                )}
              </ul>
              <p className={`${styles.net} figures`} data-full={net === TOTALS.available || undefined}>
                <span className="sr-only">{cases.score(net)}</span>
                <span aria-hidden="true">{net}</span>
              </p>
              <Button
                className={styles.load}
                aria-label={loaded ? cases.loadedName(title) : cases.loadName(title)}
                aria-disabled={loaded}
                onClick={() => onLoad(example)}
              >
                {loaded ? cases.loaded : cases.load}
              </Button>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
