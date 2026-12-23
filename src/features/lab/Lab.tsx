import { type ReactNode, type Ref, useEffect } from 'react'
import { announce as describeOutcome, headlineFindings } from '../../domain/explain.ts'
import { TOTALS } from '../../domain/rubric.ts'
import { parseMinutes, presetById, PRESETS, runScenario, sameExample, toExample } from '../../domain/scenario.ts'
import type { ScenarioControls } from '../../state/useScenario.ts'
import { useAnnounce } from '../../ui/announcer.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import { useTween } from '../../ui/useTween.ts'
import { TrackCurve } from '../masthead/TrackCurve.tsx'
import { Controls } from './Controls.tsx'
import styles from './Lab.module.css'
import { Reasons } from './Reasons.tsx'
import { Score } from './Score.tsx'
import { ScoreTape } from './ScoreTape.tsx'
import { ShareTools } from './ShareTools.tsx'
import { SlotTimeline } from './SlotTimeline.tsx'
import { WeekLanes } from './WeekLanes.tsx'

const MONDAY = 0
const SATURDAY = 5
const QUICK_PRESETS = ['overnight', 'both', 'one-minute'].map(presetById)

/** Places the masthead runner. The demo can only score between these two totals. */
const LOWEST = 365
const runnerProgress = (net: number) => 0.18 + 0.66 * ((net - LOWEST) / (TOTALS.available - LOWEST))

export function Lab({ scenario, bench }: { scenario: ScenarioControls; bench: Ref<HTMLDivElement> }) {
  const { input, outcome, badLink, change, load } = scenario
  const announce = useAnnounce()
  const net = outcome?.result.score.net ?? TOTALS.available
  const shown = useTween(net)
  const minutes = parseMinutes(input.minutes)

  useEffect(() => {
    announce(outcome ? describeOutcome(outcome.result, outcome.findings) : 'No score. Fix the start time or length.')
  }, [announce, outcome])

  /** Both answers are visible before anyone touches the switch. */
  const dayLabel = (name: string, day: number): ReactNode => (
    <>
      {name}
      {outcome && <span className="figures">{runScenario({ ...outcome.example, day }).score.net}</span>}
    </>
  )

  return (
    <section id="lab" className={`dark no-print ${styles.lab}`} aria-labelledby="question">
      <div className={`wrap ${styles.inner}`}>
        <div className={styles.opening}>
          <h1 id="question">What changes when a run starts at 8:45 AM?</h1>
          <p>
            I turned an AI-generated checklist for a beginner’s 5K plan into {TOTALS.rules} rules that say exactly what
            earns or loses points.
          </p>
          <TrackCurve progress={runnerProgress(shown)} />
        </div>

        {badLink && (
          <p role="alert" className={styles.notice}>
            That link had settings this page could not read, so this is the starting example instead.
          </p>
        )}

        <div ref={bench} id="bench" className={styles.bench} role="group" aria-label="The run and its score" tabIndex={-1}>
          <div className={styles.switch}>
            <Segmented
              legend="Day of the run, with its score"
              className={styles.days}
              options={[
                { value: 'monday', label: dayLabel('Monday', MONDAY) },
                { value: 'saturday', label: dayLabel('Saturday', SATURDAY) },
              ]}
              value={input.day === MONDAY ? 'monday' : input.day === SATURDAY ? 'saturday' : null}
              onChange={(day) => change({ day: day === 'monday' ? MONDAY : SATURDAY })}
            />
            <p>
              <b>Illustrative scenario</b> Only rules 09, 13 and 14 respond. Every other check is assumed to pass.
            </p>
          </div>

          <div className={styles.score}>
            <Score outcome={outcome} shown={shown} />
          </div>

          <div className={styles.slot}>
            {outcome ? (
              <SlotTimeline example={outcome.example} onChange={change} />
            ) : (
              <p className={styles.empty}>The timeline returns once the start time and length are valid.</p>
            )}
          </div>

          {outcome && (
            <div className={styles.reasons}>
              <Reasons outcome={outcome} change={change} />
            </div>
          )}

          <div className={styles.settings}>
            <Controls scenario={scenario} />
            <div className={styles.actions}>
              <div className={styles.presets}>
                <span id="presets">Try</span>
                <ul aria-labelledby="presets">
                  {QUICK_PRESETS.map((preset) => (
                    <li key={preset.id}>
                      <button
                        type="button"
                        aria-pressed={outcome !== null && sameExample(outcome.example, preset)}
                        onClick={() => load(toExample(preset))}
                      >
                        {preset.title}
                      </button>
                    </li>
                  ))}
                  <li>
                    <a href="#cases">All {PRESETS.length} edge cases</a>
                  </li>
                </ul>
              </div>
              <ShareTools scenario={scenario} />
            </div>
          </div>
        </div>

        {outcome && (
          <ScoreTape score={outcome.result.score} focusId={headlineFindings(outcome.findings)[0]?.id ?? '09'} />
        )}
        {minutes !== null && (
          <WeekLanes
            minutes={minutes}
            early5k={input.early5k}
            selected={outcome && { day: outcome.example.day, start: outcome.example.start }}
            onPick={change}
          />
        )}
      </div>
    </section>
  )
}
