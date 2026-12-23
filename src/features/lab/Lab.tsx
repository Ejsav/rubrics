import { type ReactNode, type Ref, useDeferredValue, useEffect } from 'react'
import { headlineFindings, LIVE_RULES } from '../../domain/explain.ts'
import { ruleById, TOTALS } from '../../domain/rubric.ts'
import { type Example, parseMinutes, PRESETS, runScenario } from '../../domain/scenario.ts'
import { MONDAY, SATURDAY } from '../../domain/time.ts'
import { useText } from '../../i18n/language.tsx'
import { bySentence } from '../../i18n/rich.tsx'
import type { ScenarioControls } from '../../state/useScenario.ts'
import { useAnnounce } from '../../ui/announcer.tsx'
import { Closer } from '../../ui/Closer.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import { StepMark } from '../../ui/StepHead.tsx'
import { STEPS } from '../../ui/steps.ts'
import { Cases } from '../cases/Cases.tsx'
import { Race } from '../track/Race.tsx'
import { Controls } from './Controls.tsx'
import styles from './Lab.module.css'
import { Presets } from './Presets.tsx'
import { Rules } from './Rules.tsx'
import { Score } from './Score.tsx'
import { ScoreTape } from './ScoreTape.tsx'
import { SlotTimeline } from './SlotTimeline.tsx'
import { spokenResult } from './spokenResult.ts'
import { WeekLanes } from './WeekLanes.tsx'
import { Words } from './Words.tsx'

type Props = {
  scenario: ScenarioControls
  bench: Ref<HTMLDivElement>
  /** Loads a run and brings the reader back to the timeline. */
  onOpen: (example: Example) => void
}

export function Lab({ scenario, bench, onOpen }: Props) {
  const text = useText()
  const { lab } = text
  const { input, outcome, beat, badLink, change } = scenario
  const announce = useAnnounce()

  useEffect(() => {
    announce(outcome ? spokenResult(outcome, text) : text.lab.announceInvalid)
  }, [announce, outcome, text])

  /** Both answers are visible before anyone touches the switch. */
  const dayLabel = (day: number): ReactNode => (
    <>
      <span>{text.day(day)}</span>{' '}
      {outcome && <span className="figures">{runScenario({ ...outcome.example, day }).score.net}</span>}
    </>
  )

  return (
    <section id="lab" className={`dark no-print ${styles.lab}`} aria-labelledby="lab-title">
      <div className={`wrap ${styles.inner}`}>
        <header className={styles.opening}>
          <div>
            <StepMark number={1}>{text.step(1, STEPS.length)}</StepMark>
            <h1 id="lab-title">{lab.question}</h1>
            <p className="phrases">{bySentence(lab.intro(TOTALS.rules))}</p>
          </div>
          <Race lost={outcome?.findings.filter((finding) => finding.active).map((finding) => finding.id)} />
        </header>

        {badLink && (
          <p role="alert" className={styles.notice}>
            {lab.badLink}
          </p>
        )}

        <div
          ref={bench}
          id="bench"
          className={styles.bench}
          data-pace={beat.pace}
          role="group"
          aria-label={lab.bench}
          tabIndex={-1}
        >
          <section className={styles.run} aria-labelledby="run-title">
            <Station id="run-title" beat={beat.count} note={lab.scenario}>
              {lab.run}
            </Station>
            <Segmented
              legend={lab.days}
              className={styles.days}
              options={[
                { value: 'monday', label: dayLabel(MONDAY) },
                { value: 'saturday', label: dayLabel(SATURDAY) },
              ]}
              value={input.day === MONDAY ? 'monday' : input.day === SATURDAY ? 'saturday' : null}
              onChange={(day) => change({ day: day === 'monday' ? MONDAY : SATURDAY }, 'full')}
            />
            {outcome ? (
              <SlotTimeline example={outcome.example} beat={beat} onChange={change} />
            ) : (
              <p className={styles.empty}>{lab.noTimeline}</p>
            )}
            <div className={styles.settings}>
              <Controls scenario={scenario} />
              <Presets scenario={scenario} />
            </div>
          </section>

          <section className={styles.rules} aria-labelledby="rules-title">
            <Station id="rules-title" beat={beat.count}>
              {lab.rules}
            </Station>
            <Rules outcome={outcome} beat={beat.count} change={change} />
          </section>

          <section className={styles.score} aria-labelledby="score-title">
            <Station id="score-title" beat={beat.count}>
              {lab.score}
            </Station>
            <Score scenario={scenario} />
          </section>
        </div>

        <CloserLook scenario={scenario} onOpen={onOpen} />
      </div>
    </section>
  )
}

/** A stop on the line that runs through the bench. Each change sends a light along it. */
function Station({ id, beat, note, children }: { id: string; beat: number; note?: string; children: string }) {
  return (
    <div className={styles.station}>
      <h2 id={id}>{children}</h2>
      {note && <p>{note}</p>}
      <span className={styles.wire} aria-hidden="true">
        <i key={beat} />
      </span>
    </div>
  )
}

/** Everything else the run can tell you, one tap away. */
function CloserLook({ scenario: { input, outcome, change }, onOpen }: Pick<Props, 'scenario' | 'onOpen'>) {
  const { closer, duration } = useText()
  // The map scores all 10,080 minutes of the week, so it follows a beat behind the controls.
  const minutes = useDeferredValue(parseMinutes(input.minutes))
  const early5k = useDeferredValue(input.early5k)
  return (
    <div className={styles.closer}>
      <h2>{closer.title}</h2>
      <Closer id="points" icon="bars" title={closer.tape.title} line={closer.tape.line}>
        {outcome && (
          <ScoreTape score={outcome.result.score} focusId={headlineFindings(outcome.findings)[0]?.id ?? LIVE_RULES[0]} />
        )}
      </Closer>
      <Closer id="week" icon="week" title={closer.week.title} line={closer.week.line(duration(minutes ?? 30))}>
        {minutes !== null && (
          <WeekLanes
            minutes={minutes}
            early5k={early5k}
            selected={outcome && { day: outcome.example.day, start: outcome.example.start }}
            onPick={change}
          />
        )}
      </Closer>
      <Closer id="cases" icon="lens" title={closer.cases.title(PRESETS.length)} line={closer.cases.line(ruleById('09').weight)}>
        <Cases current={outcome?.example ?? null} onLoad={onOpen} />
      </Closer>
      <Closer id="words" icon="book" title={closer.words.title} line={closer.words.line}>
        <Words />
      </Closer>
    </div>
  )
}
