import { type CSSProperties, type KeyboardEvent, type PointerEvent, useId, useState } from 'react'
import { sessionSpan } from '../../domain/explain.ts'
import { type Example, LENGTH_LIMITS } from '../../domain/scenario.ts'
import { DAY_MINUTES, isWeekday, toClock } from '../../domain/time.ts'
import { conflictsFor, place, type Span, ticksFor, viewFor, type Zone, zonesWithin } from '../../domain/timeline.ts'
import { useText } from '../../i18n/language.tsx'
import { bold } from '../../i18n/rich.tsx'
import type { Pace } from '../../state/useScenario.ts'
import { Hatch } from '../../ui/Hatch.tsx'
import styles from './SlotTimeline.module.css'

type Props = {
  example: Example
  /** A new count sends the light along the run again. */
  beat: { count: number; pace: Pace }
  onChange: (part: { start?: string; minutes?: string }) => void
}

type Drag = { mode: 'start' | 'length'; x: number; origin: Example; view: Span; minutesPerPixel: number }

const TUESDAY = 1
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const percent = (value: number) => `${value.toFixed(3)}%`

/** Left and width of a span inside the view. */
const box = (span: Span, view: Span) => {
  const left = place(span.from, view)
  return { left: percent(left), width: percent(place(span.to, view) - left) }
}

/** The longest stretch of the run with no conflict, which is where its length label can sit. */
function longestClear(session: Span, conflicts: readonly Zone[]): Span {
  const edges = [session.from, ...conflicts.flatMap((zone) => [zone.from, zone.to]), session.to]
  let best: Span = { from: session.from, to: session.from }
  for (let i = 0; i < edges.length; i += 2) {
    const gap = { from: edges[i] ?? 0, to: edges[i + 1] ?? 0 }
    if (gap.to - gap.from > best.to - best.from) best = gap
  }
  return best
}

const middleOf = (zone: Zone, view: Span) => place((zone.from + zone.to) / 2, view)

/** Roughly how wide some words are, in letters, with a gap after them. A Chinese character takes the room of two. */
const lettersIn = (words: string) => words.replace(/<.*?>/g, '').replace(/\p{Script=Han}/gu, '--').length + 1

/** The share of the axis that each letter can take up before two neighbors meet. */
function roomPerLetter(labels: readonly { at: number; letters: number }[]): string {
  const rooms = labels.slice(1).map(({ at, letters }, i) => {
    const before = labels[i]
    return before ? (at - before.at) / ((letters + before.letters) / 2) : 100
  })
  return Math.min(100, ...rooms).toFixed(3)
}

const zoneKey = (zone: Zone) => `${zone.kind}${zone.offset}`

/** How far along the run a conflict begins, from 0 to 1. */
const reach = (zone: Zone, session: Span) =>
  ({ '--reach': ((zone.from - session.from) / (session.to - session.from)).toFixed(3) }) as CSSProperties

export function SlotTimeline({ example, beat, onChange }: Props) {
  const text = useText()
  const { lab } = text
  const hint = useId()
  // The axis holds still during a drag and settles around the run on release.
  const [drag, setDrag] = useState<Drag | null>(null)

  const session = sessionSpan(example)
  const view = drag?.view ?? viewFor(session)
  const conflicts = conflictsFor(example.day, session)
  const clear = longestClear(session, conflicts)
  const measured = conflicts.map((zone) => {
    const length = text.duration(zone.to - zone.from)
    const words = (zone.kind === 'work' ? lab.insideWork : lab.insideNight)(length)
    return { zone, at: middleOf(zone, view), length, words }
  })
  const room = {
    '--room': roomPerLetter(measured.map(({ at, words }) => ({ at, letters: lettersIn(words) }))),
    '--room-short': roomPerLetter(measured.map(({ at, length }) => ({ at, letters: lettersIn(length) }))),
  }
  const midnight = place(DAY_MINUTES, view)
  // Close to the edge there is no room for the name, and the run never reaches that day.
  const showsNextDay = midnight < 88

  // Tuesday has work on every neighboring day, so it yields every possible band.
  // Weekend work bands stay mounted but transparent, which lets them fade.
  const bands = zonesWithin(TUESDAY, view).map((zone) => ({
    ...zone,
    on: zone.kind === 'night' || isWeekday(example.day + zone.offset),
  }))

  const setStart = (minute: number) => onChange({ start: toClock(clamp(minute, 0, DAY_MINUTES - 1)) })
  const setLength = (minutes: number) => onChange({ minutes: String(clamp(minutes, LENGTH_LIMITS.min, LENGTH_LIMITS.max)) })

  function beginDrag(mode: Drag['mode'], event: PointerEvent<HTMLElement>) {
    // Both handles are positioned against the plot, so its width gives the scale.
    const width = event.currentTarget.offsetParent?.clientWidth
    if (event.button !== 0 || !width) return
    event.currentTarget.setPointerCapture(event.pointerId)
    setDrag({ mode, x: event.clientX, origin: example, view, minutesPerPixel: (view.to - view.from) / width })
  }

  function moveDrag(event: PointerEvent<HTMLElement>) {
    if (!drag) return
    // One-minute precision when there is room for it, five-minute steps when there is not.
    const step = drag.minutesPerPixel <= 0.25 ? 1 : 5
    const moved = (event.clientX - drag.x) * drag.minutesPerPixel
    const origin = sessionSpan(drag.origin)
    if (drag.mode === 'start') {
      const latest = Math.min(DAY_MINUTES - 1, drag.view.to - drag.origin.minutes)
      setStart(clamp(Math.round((origin.from + moved) / step) * step, Math.max(0, drag.view.from), latest))
    } else {
      const end = clamp(Math.round((origin.to + moved) / step) * step, origin.from + 1, drag.view.to)
      setLength(end - origin.from)
    }
  }

  const endDrag = () => setDrag(null)
  const dragProps = (mode: Drag['mode']) => ({
    onPointerDown: (event: PointerEvent<HTMLElement>) => beginDrag(mode, event),
    onPointerMove: moveDrag,
    onPointerUp: endDrag,
    onPointerCancel: endDrag,
  })

  function onKey(mode: Drag['mode'], event: KeyboardEvent) {
    const by = event.shiftKey ? 15 : 1
    const now = mode === 'start' ? session.from : example.minutes
    const [first, last] = mode === 'start' ? [0, DAY_MINUTES - 1] : [LENGTH_LIMITS.min, LENGTH_LIMITS.max]
    const next = {
      ArrowRight: now + by,
      ArrowUp: now + by,
      ArrowLeft: now - by,
      ArrowDown: now - by,
      PageUp: now + 60,
      PageDown: now - 60,
      Home: first,
      End: last,
    }[event.key]
    if (next === undefined) return
    event.preventDefault()
    if (mode === 'start') setStart(next)
    else setLength(next)
  }

  const bar = box(session, view)

  return (
    <div className={styles.timeline} data-dragging={drag !== null || undefined} data-pace={beat.pace}>
      <div className={styles.days} data-pair={showsNextDay || undefined} aria-hidden="true">
        <DayName day={example.day} at={Math.max(0, place(0, view))} />
        {showsNextDay && <DayName day={example.day + 1} at={midnight} />}
      </div>

      <div className={styles.plot}>
        {bands.map((zone) => (
          <div key={zoneKey(zone)} className={styles.zone} data-kind={zone.kind} data-on={zone.on} style={box(zone, view)}>
            <ZoneLabel zone={zone} day={text.day(example.day + zone.offset)} />
          </div>
        ))}

        <div aria-hidden="true">
          {ticksFor(view).map(({ at, room: own }) => (
            <span
              key={at}
              className={styles.tick}
              data-major={own !== null || undefined}
              data-midnight={at % DAY_MINUTES === 0 || undefined}
              data-last={at === view.to || undefined}
              style={{ '--at': place(at, view).toFixed(3), '--room': own?.toFixed(3) } as CSSProperties}
            >
              {own !== null && <span>{text.timeShort(at)}</span>}
            </span>
          ))}
        </div>

        <span className={`${styles.time} ${styles.from} figures`} style={{ right: percent(100 - place(session.from, view)) }}>
          {text.time(session.from)}
        </span>
        <span className={`${styles.time} ${styles.until} figures`} style={{ left: percent(place(session.to, view)) }}>
          {text.time(session.to)}
        </span>

        <div
          className={styles.bar}
          style={bar}
          role="slider"
          tabIndex={0}
          aria-label={lab.sliderStart}
          aria-describedby={hint}
          aria-valuemin={0}
          aria-valuemax={DAY_MINUTES - 1}
          aria-valuenow={session.from}
          aria-valuetext={lab.startValue(text.time(session.from), text.day(example.day))}
          onKeyDown={(event) => onKey('start', event)}
          {...dragProps('start')}
        >
          {conflicts.map((zone) => (
            <span
              // Restarted with the light, which sets the overlap off as it gets there.
              key={`${zoneKey(zone)}/${beat.count}`}
              className={styles.conflict}
              style={{ ...box(zone, session), ...reach(zone, session) }}
            >
              <Hatch color="var(--salmon)" ground="var(--green)" angle={zone.kind === 'work' ? 45 : 135} />
            </span>
          ))}
          <span className={styles.length} style={box(clear, session)}>
            <span>{text.duration(example.minutes)}</span>
          </span>
          {!drag && <span key={beat.count} className={styles.scan} aria-hidden="true" />}
        </div>
        <div
          className={styles.end}
          style={{ left: percent(place(session.to, view)) }}
          role="slider"
          tabIndex={0}
          aria-label={lab.sliderLength}
          aria-describedby={hint}
          aria-valuemin={LENGTH_LIMITS.min}
          aria-valuemax={LENGTH_LIMITS.max}
          aria-valuenow={example.minutes}
          aria-valuetext={lab.lengthValue(text.minutes(example.minutes), text.time(session.to))}
          onKeyDown={(event) => onKey('length', event)}
          {...dragProps('length')}
        />

        {measured.map(({ zone, at, words }) => (
          <div
            key={`${zoneKey(zone)}/${beat.count}`}
            className={styles.bracket}
            data-kind={zone.kind}
            style={{ ...box(zone, view), ...reach(zone, session) }}
          >
            <p style={{ ...room, '--at': at.toFixed(3) } as CSSProperties}>{bold(words)}</p>
          </div>
        ))}
      </div>
      {/* One hint at a time: how to drag, or how the keys work once the bar has the keyboard. */}
      <p className={styles.hint}>
        <span>{lab.drag}</span>
        <span id={hint}>{lab.keys}</span>
      </p>
    </div>
  )
}

/** Sits where its day begins. On phones, two names on one axis use their short forms. */
function DayName({ day, at }: { day: number; at: number }) {
  const text = useText()
  const full = text.day(day)
  const short = text.dayShort(day)
  const style = { '--at': percent(at), '--letters': full.length, '--short-letters': short.length }
  return (
    <span className={styles.day} style={style as CSSProperties}>
      <span className={styles.full}>{full}</span>
      <span className={styles.short}>{short}</span>
    </span>
  )
}

/** The longest version that fits is drawn over the shorter ones, so a narrow zone never cuts a word. */
function ZoneLabel({ zone, day }: { zone: Zone & { on: boolean }; day: string }) {
  const { lab } = useText()
  const { name, short, hours } =
    zone.kind === 'night' ? lab.night : zone.on ? lab.work : { name: lab.noWork(day), short: lab.noWorkShort, hours: '' }
  return (
    <>
      <span className="sr-only">{`${name} ${hours}`.trim()}</span>
      {[[short], [name], [name, hours]].map((parts, version) => (
        <span key={version} className={styles.zoneLabel} aria-hidden="true">
          <span>{parts.map((part, i) => part && <span key={part}>{i ? part : <b>{part}</b>}</span>)}</span>
        </span>
      ))}
    </>
  )
}
