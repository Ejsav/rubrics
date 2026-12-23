import { DAY_MINUTES, isWeekday } from './time.ts'

/** Minutes from midnight on the chosen day. Can be negative or run past 1440. */
export type Span = { from: number; to: number }
export type ZoneKind = 'work' | 'night'
export type Zone = Span & { kind: ZoneKind; /** Day the zone belongs to, relative to the chosen day. */ offset: number }

// These mirror the windows inside kit/scoring.ts. timeline.test.ts checks that
// the two always agree, so a picture can never contradict a score.
const WORK: Span = { from: 9 * 60, to: 17 * 60 }
const NIGHT: Span = { from: 23 * 60, to: DAY_MINUTES + 5 * 60 }

/** Every protected window that could touch a session starting on this day. */
export function zonesFor(day: number): Zone[] {
  const zones: Zone[] = []
  for (let offset = -1; offset <= 2; offset++) {
    const base = offset * DAY_MINUTES
    if (isWeekday(day + offset)) zones.push({ kind: 'work', offset, from: base + WORK.from, to: base + WORK.to })
    zones.push({ kind: 'night', offset, from: base + NIGHT.from, to: base + NIGHT.to })
  }
  return zones
}

const clip = (span: Span, to: Span): Span => ({
  from: Math.max(span.from, to.from),
  to: Math.min(span.to, to.to),
})

/** The visible part of each zone. Zones that only touch the edge are dropped. */
export function zonesWithin(day: number, view: Span): Zone[] {
  return zonesFor(day)
    .map((zone) => ({ ...zone, ...clip(zone, view) }))
    .filter((zone) => zone.to > zone.from)
}

/** The exact minutes where a session runs into work or overnight hours. */
export const conflictsFor = (day: number, session: Span): Zone[] => zonesWithin(day, session)

export const minutesIn = (zones: readonly Zone[], kind: ZoneKind) =>
  zones.reduce((sum, zone) => (zone.kind === kind ? sum + zone.to - zone.from : sum), 0)

/**
 * Picks a window that keeps the session large without losing its surroundings.
 * Half-hour rounding keeps the axis still while someone nudges by a minute.
 */
export function viewFor(session: Span): Span {
  const pad = Math.max(45, Math.round((session.to - session.from) * 0.5))
  const step = session.to - session.from > 360 ? 60 : 30
  return {
    from: Math.floor((session.from - pad) / step) * step,
    to: Math.ceil((session.to + pad) / step) * step,
  }
}

export type Tick = {
  at: number
  /** The share of the axis that a time here has to itself, or null where only a line belongs. */
  room: number | null
}

const SCALES = [
  { upTo: 150, step: 15, label: 30 },
  { upTo: 300, step: 30, label: 60 },
  { upTo: 660, step: 60, label: 120 },
  { upTo: 1320, step: 60, label: 180 },
  { upTo: Infinity, step: 120, label: 360 },
]

export function ticksFor(view: Span): Tick[] {
  const span = view.to - view.from
  const scale = SCALES.find((item) => span <= item.upTo) ?? { step: 120, label: 360 }
  const ticks: Tick[] = []
  for (let at = Math.ceil(view.from / scale.step) * scale.step; at <= view.to; at += scale.step) {
    // Every second time can go when they get tight, then every second one of the rest.
    const reach = [4, 2, 1].find((times) => at % (scale.label * times) === 0)
    ticks.push({ at, room: reach ? Math.min(100, (reach * scale.label * 100) / span) : null })
  }
  return ticks
}

/** Position of a minute inside a view, as a percentage. */
export const place = (minute: number, view: Span) => ((minute - view.from) / (view.to - view.from)) * 100
