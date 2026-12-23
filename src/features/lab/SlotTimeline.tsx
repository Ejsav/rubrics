import { type CSSProperties, type KeyboardEvent, type PointerEvent, useState } from 'react'
import { sessionSpan } from '../../domain/explain.ts'
import { type Example, LENGTH_LIMITS } from '../../domain/scenario.ts'
import { DAY_MINUTES, dayName, formatDuration, formatTime, isWeekday, plural, toClock } from '../../domain/time.ts'
import { conflictsFor, place, type Span, ticksFor, viewFor, type Zone, zonesWithin } from '../../domain/timeline.ts'
import { Hatch } from '../../ui/Hatch.tsx'
import styles from './SlotTimeline.module.css'

type Props = {
  example: Example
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

/** Labels near an edge line up with their mark instead of centering on it, so they are never cut. */
const edgeOf = (at: number, margin: number) => (at < margin ? 'left' : at > 100 - margin ? 'right' : undefined)

const zoneKey = (zone: Zone) => `${zone.kind}${zone.offset}`

export function SlotTimeline({ example, onChange }: Props) {
  // The axis holds still during a drag and settles around the run on release.
  const [drag, setDrag] = useState<Drag | null>(null)

  const session = sessionSpan(example)
  const view = drag?.view ?? viewFor(session)
  const conflicts = conflictsFor(example.day, session)
  const clear = longestClear(session, conflicts)
  const ticks = ticksFor(view)
  const [first, second] = ticks.filter((tick) => tick.label).map((tick) => place(tick.at, view))
  const spacing = (second ?? 100) - (first ?? 0)
  const midnight = place(DAY_MINUTES, view)
  // Close to the edge there is no room for the name, and the run never reaches that day.
  const showsNextDay = midnight < 88
  // Two conflicts can sit closer together than their full labels.
  const crowded = conflicts.some((zone, i) => {
    const before = conflicts[i - 1]
    return before && middleOf(zone, view) - middleOf(before, view) < 28
  })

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
    <div className={styles.timeline} data-dragging={drag !== null || undefined}>
      <div className={styles.days} data-pair={showsNextDay || undefined} aria-hidden="true">
        <DayName day={example.day} at={Math.max(0, place(0, view))} />
        {showsNextDay && <DayName day={example.day + 1} at={midnight} />}
      </div>

      <div className={styles.plot}>
        {bands.map((zone) => (
          <div key={zoneKey(zone)} className={styles.zone} data-kind={zone.kind} data-on={zone.on} style={box(zone, view)}>
            <ZoneLabel zone={zone} day={dayName(example.day + zone.offset)} />
          </div>
        ))}

        <div
          className={styles.ticks}
          data-tight={spacing < 24 || undefined}
          aria-hidden="true"
        >
          {ticks.map((tick) => (
            <span
              key={tick.at}
              className={styles.tick}
              data-major={tick.label !== null || undefined}
              data-midnight={tick.at % DAY_MINUTES === 0 || undefined}
              data-edge={edgeOf(place(tick.at, view), 6)}
              style={{ left: percent(place(tick.at, view)) }}
            >
              {tick.label && <span>{tick.label}</span>}
            </span>
          ))}
        </div>

        <span className={`${styles.time} ${styles.from} figures`} style={{ right: percent(100 - place(session.from, view)) }}>
          {formatTime(session.from)}
        </span>
        <span className={`${styles.time} ${styles.until} figures`} style={{ left: percent(place(session.to, view)) }}>
          {formatTime(session.to)}
        </span>

        <div
          className={styles.bar}
          style={bar}
          role="slider"
          tabIndex={0}
          aria-label="Start time"
          aria-valuemin={0}
          aria-valuemax={DAY_MINUTES - 1}
          aria-valuenow={session.from}
          aria-valuetext={`${formatTime(session.from)}, ${dayName(example.day)}`}
          onKeyDown={(event) => onKey('start', event)}
          {...dragProps('start')}
        >
          {conflicts.map((zone) => (
            <span key={zoneKey(zone)} className={styles.conflict} style={box(zone, session)}>
              <Hatch color="var(--salmon)" ground="var(--green)" angle={zone.kind === 'work' ? 45 : 135} />
            </span>
          ))}
          <span className={styles.length} style={box(clear, session)}>
            <span>{formatDuration(example.minutes)}</span>
          </span>
        </div>
        <div
          className={styles.end}
          style={{ left: percent(place(session.to, view)) }}
          role="slider"
          tabIndex={0}
          aria-label="Length"
          aria-valuemin={LENGTH_LIMITS.min}
          aria-valuemax={LENGTH_LIMITS.max}
          aria-valuenow={example.minutes}
          aria-valuetext={`${plural(example.minutes, 'minute')}, ends ${formatTime(session.to)}`}
          onKeyDown={(event) => onKey('length', event)}
          {...dragProps('length')}
        />

        {conflicts.map((zone) => (
          <div
            key={zoneKey(zone)}
            className={styles.bracket}
            data-kind={zone.kind}
            data-shared={conflicts.length > 1 || undefined}
            data-crowded={crowded || undefined}
            style={box(zone, view)}
          >
            <p data-edge={conflicts.length > 1 ? undefined : edgeOf(middleOf(zone, view), 32)}>
              <b className="figures">{formatDuration(zone.to - zone.from)}</b>
              <span> {zone.kind === 'work' ? 'inside work hours' : 'overnight'}</span>
            </p>
          </div>
        ))}
      </div>
      <p className={styles.hint}>
        Drag the bar to move the run, or its right edge to change the length.{' '}
        <span>Arrow keys move by one minute. Add Shift for 15.</span>
      </p>
    </div>
  )
}

/** Sits where its day begins. On phones, two names on one axis shorten to "Wed" and "Thu". */
function DayName({ day, at }: { day: number; at: number }) {
  const name = dayName(day)
  return (
    <span className={styles.day} style={{ '--at': percent(at), '--letters': name.length } as CSSProperties}>
      {name.slice(0, 3)}
      <span>{name.slice(3)}</span>
    </span>
  )
}

/** The longest version that fits is drawn over the shorter ones, so a narrow zone never cuts a word. */
function ZoneLabel({ zone, day }: { zone: Zone & { on: boolean }; day: string }) {
  const night = zone.kind === 'night'
  const short = night ? 'Night' : zone.on ? 'Work' : 'No work'
  const name = night ? 'Overnight' : zone.on ? 'Work hours' : `No work on ${day}`
  const hours = night ? '11 PM to 5 AM' : zone.on ? '9 AM to 5 PM' : ''
  return (
    <>
      <span className="sr-only">
        {name} {hours}
      </span>
      {[[short], [name], [name, hours]].map((parts) => (
        <span key={parts.join()} className={styles.zoneLabel} aria-hidden="true">
          <span>
            {parts.map((part, i) => part && <span key={part}>{i ? part : <b>{part}</b>} </span>)}
          </span>
        </span>
      ))}
    </>
  )
}
