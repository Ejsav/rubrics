import { type PointerEvent, useMemo, useRef, useState } from 'react'
import { runScenario } from '../../domain/scenario.ts'
import {
  DAY_MINUTES,
  dayName,
  DAYS,
  formatDuration,
  formatRange,
  formatTime,
  formatTimeShort,
  toClock,
  toMinutes,
} from '../../domain/time.ts'
import { isOpen, openMinutes, type StartBand, sweepWeek } from '../../domain/week.ts'
import styles from './WeekLanes.module.css'

type Props = {
  minutes: number
  early5k: boolean
  /** Null while the start time is invalid. */
  selected: { day: number; start: string } | null
  onPick: (pick: { day: number; start: string }) => void
}

type Probe = { day: number; start: string }

const HOURS = [0, 3, 6, 9, 12, 15, 18, 21, 24]
const percent = (minute: number) => `${((minute / DAY_MINUTES) * 100).toFixed(3)}%`

/** Every possible start minute in the week, scored for this length and drawn as seven lanes. */
export function WeekLanes({ minutes, early5k, selected, onPick }: Props) {
  const lanes = useRef<HTMLDivElement>(null)
  const [probe, setProbe] = useState<Probe | null>(null)
  const week = useMemo(() => sweepWeek(minutes, early5k), [minutes, early5k])
  const open = openMinutes(week)

  function locate(event: PointerEvent): Probe | null {
    const area = lanes.current?.getBoundingClientRect()
    if (!area) return null
    const step = event.pointerType === 'mouse' ? 5 : 15
    const day = Math.floor(((event.clientY - area.top) / area.height) * DAYS.length)
    const minute = Math.round((((event.clientX - area.left) / area.width) * DAY_MINUTES) / step) * step
    return {
      day: Math.min(DAYS.length - 1, Math.max(0, day)),
      start: toClock(Math.min(DAY_MINUTES - step, Math.max(0, minute))),
    }
  }

  function press(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    const spot = locate(event)
    if (spot) onPick(spot)
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const spot = locate(event)
    if (event.pointerType === 'mouse') setProbe(spot)
    if (spot && event.currentTarget.hasPointerCapture(event.pointerId)) onPick(spot)
  }

  return (
    <section className={styles.week} aria-labelledby="week-title">
      <header className={styles.head}>
        <h2 id="week-title">Every start time this week, for a {formatDuration(minutes)} run</h2>
        <p className={styles.reading}>
          {probe ? (
            <ProbeReading probe={probe} minutes={minutes} early5k={early5k} />
          ) : (
            <>
              <b className="figures">{open.toLocaleString('en-US')}</b> of{' '}
              <span className="figures">{(DAYS.length * DAY_MINUTES).toLocaleString('en-US')}</span> start minutes fit
            </>
          )}
        </p>
      </header>

      <div className={styles.grid}>
        <ul className={styles.names} aria-hidden="true">
          {DAYS.map((name, day) => (
            <li key={name} data-selected={day === selected?.day || undefined}>
              {name.slice(0, 3)}
            </li>
          ))}
        </ul>
        {/* A pointer shortcut. The day and start fields do the same job from the keyboard. */}
        <div
          ref={lanes}
          className={styles.lanes}
          data-testid="week-lanes"
          aria-hidden="true"
          onPointerDown={press}
          onPointerMove={move}
          onPointerLeave={() => setProbe(null)}
        >
          {week.map((bands, day) => (
            <div key={dayName(day)} className={styles.lane} data-selected={day === selected?.day || undefined}>
              {bands.map((band) => (
                <span
                  key={band.from}
                  className={styles.band}
                  data-kind={isOpen(band) ? 'open' : band.work ? 'work' : 'night'}
                  style={{ left: percent(band.from), width: percent(band.to - band.from) }}
                >
                  <span className="figures">{band.net}</span>
                </span>
              ))}
              {day === selected?.day && (
                <span className={styles.pin} style={{ left: percent(toMinutes(selected.start)) }} />
              )}
              {day === probe?.day && <span className={styles.probe} style={{ left: percent(toMinutes(probe.start)) }} />}
            </div>
          ))}
        </div>
        <div className={styles.axis} aria-hidden="true">
          {HOURS.map((hour) => (
            <span key={hour} style={{ left: percent(hour * 60) }}>
              {formatTimeShort(hour * 60)}
            </span>
          ))}
        </div>
      </div>

      <div className={styles.foot}>
        <ul className={styles.key} aria-hidden="true">
          <li data-kind="open">Fits</li>
          <li data-kind="work">Runs into work</li>
          <li data-kind="night">Overnight</li>
        </ul>
        <p className={styles.hint}>Select or drag across a lane to test that start.</p>
      </div>

      <details className={styles.list}>
        <summary>Read the open start times as a list</summary>
        <dl>
          {week.map((bands, day) => (
            <div key={dayName(day)}>
              <dt>{dayName(day)}</dt>
              <dd>{describeOpen(bands)}</dd>
            </div>
          ))}
        </dl>
      </details>
    </section>
  )
}

function ProbeReading({ probe, minutes, early5k }: { probe: Probe; minutes: number; early5k: boolean }) {
  const { score } = runScenario({ ...probe, minutes, early5k })
  const from = toMinutes(probe.start)
  return (
    <>
      {dayName(probe.day)}, {formatRange(from, from + minutes)}: <b className="figures">{score.net}</b>
    </>
  )
}

function describeOpen(bands: readonly StartBand[]): string {
  const open = bands.filter(isOpen)
  if (!open.length) return 'No start fits a run this long.'
  return open
    .map(({ from, to }) => (to - from === 1 ? `at ${formatTime(from)}` : `${formatTime(from)} to ${formatTime(to - 1)}`))
    .join(', and ')
}
