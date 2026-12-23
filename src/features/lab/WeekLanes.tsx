import { type PointerEvent, useMemo, useRef, useState } from 'react'
import { runScenario } from '../../domain/scenario.ts'
import { DAY_MINUTES, DAYS, toClock, toMinutes } from '../../domain/time.ts'
import { isOpen, openMinutes, type StartBand, sweepWeek } from '../../domain/week.ts'
import type { Catalog } from '../../i18n/en.ts'
import { useText } from '../../i18n/language.tsx'
import { bold } from '../../i18n/rich.tsx'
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
  const text = useText()
  const lanes = useRef<HTMLDivElement>(null)
  const [probe, setProbe] = useState<Probe | null>(null)
  const week = useMemo(() => sweepWeek(minutes, early5k), [minutes, early5k])
  const reading = probe
    ? describeProbe(probe, minutes, early5k, text)
    : text.week.reading(text.number(openMinutes(week)), text.number(DAYS.length * DAY_MINUTES))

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
    <section aria-label={text.closer.week.title}>
      <p className={styles.reading}>{bold(reading)}</p>

      <div className={styles.grid}>
        <ul className={styles.names} aria-hidden="true">
          {DAYS.map((day) => (
            <li key={day} data-selected={day === selected?.day || undefined}>
              {text.dayShort(day)}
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
            <div key={day} className={styles.lane} data-selected={day === selected?.day || undefined}>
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
              {inTwo(text.timeShort(hour * 60)).map((part) => (
                <span key={part}>{part}</span>
              ))}
            </span>
          ))}
        </div>
      </div>

      <div className={styles.foot}>
        <ul className={styles.key} aria-hidden="true">
          <li data-kind="open">{text.week.fits}</li>
          <li data-kind="work">{text.week.work}</li>
          <li data-kind="night">{text.week.night}</li>
        </ul>
        <p>{text.week.hint}</p>
      </div>

      <details className={styles.list}>
        <summary className="reveal">{text.week.asList}</summary>
        <dl>
          {week.map((bands, day) => (
            <div key={day}>
              <dt>{text.day(day)}</dt>
              <dd>{describeOpen(bands, text)}</dd>
            </div>
          ))}
        </dl>
      </details>
    </section>
  )
}

/** The hour and its part of the day, in the order the language says them. They stack on a phone. */
function inTwo(time: string): string[] {
  const words = time.replace(/\s/, ' ')
  const cut = words.search(/\d/) || words.search(' ')
  return [words.slice(0, cut), words.slice(cut)]
}

function describeProbe(probe: Probe, minutes: number, early5k: boolean, text: Catalog): string {
  const { score } = runScenario({ ...probe, minutes, early5k })
  const from = toMinutes(probe.start)
  return text.week.probe(text.day(probe.day), text.range(from, from + minutes), score.net)
}

function describeOpen(bands: readonly StartBand[], { week, time }: Catalog): string {
  const open = bands.filter(isOpen)
  if (!open.length) return week.none
  return week.join(open.map(({ from, to }) => (to - from === 1 ? week.at(time(from)) : week.between(time(from), time(to - 1)))))
}
