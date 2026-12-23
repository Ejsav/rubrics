type Point = readonly [x: number, y: number]

/** A family of lanes that fan out at the start and close up on the straight. */
export type TrackShape = {
  width: number
  height: number
  lanes: readonly number[]
  /** Bezier points for a lane: start, two handles, and where the straight begins. */
  curve: (lane: number) => readonly [Point, Point, Point, Point]
  /** Where the straight ends. The finish line stands here. */
  finish: number
}

const FOURTEEN = Array.from({ length: 14 }, (_, lane) => lane)

/** Beside the headline on wide screens: one lane for each of the 14 rules. */
export const RACE: TrackShape = {
  width: 720,
  height: 330,
  lanes: FOURTEEN,
  curve: (lane) => {
    const straight = 32 + lane * 15
    return [
      [lane * 25, 330],
      [120 + lane * 21, 262 + lane * 3],
      [196 + lane * 15, straight],
      [470 + lane * 6, straight],
    ]
  },
  finish: 640,
}

/** The same race under the introduction on small screens. */
export const RACE_BAND: TrackShape = {
  width: 390,
  height: 116,
  lanes: FOURTEEN,
  curve: (lane) => {
    const straight = 10 + lane * 7
    return [
      [lane * 13, 116],
      [54 + lane * 11, 96 + lane],
      [86 + lane * 9, straight],
      [214 + lane * 4, straight],
    ]
  },
  finish: 344,
}

/** The quieter masthead of the one-page sheet and the exported slides. Lane 3 is the lime one. */
export const CORNER: TrackShape = {
  width: 760,
  height: 330,
  lanes: [-3, -2, -1, 0, 1, 2, 3, 4],
  curve: (lane) => {
    const straight = 46 + lane * 13
    return [
      [130 + lane * 36, 330],
      [250 + lane * 33, 246 + lane * 3],
      [316 + lane * 19, straight],
      [620 + lane * 6, straight],
    ]
  },
  finish: 760,
}

export function lanePath(shape: TrackShape, lane: number, end = shape.width): string {
  const [start, c1, c2, straight] = shape.curve(lane).map((point) => point.join(' '))
  return `M${start} C${c1} ${c2} ${straight} H${end}`
}

/** A point along the curved part of a lane, from 0 at the start to 1 where the straight begins. */
export function pointOn(shape: TrackShape, lane: number, t: number): Point {
  const [start, c1, c2, end] = shape.curve(lane)
  const at = (axis: 0 | 1) =>
    (1 - t) ** 3 * start[axis] + 3 * (1 - t) ** 2 * t * c1[axis] + 3 * (1 - t) * t ** 2 * c2[axis] + t ** 3 * end[axis]
  return [at(0), at(1)]
}

const SAMPLES = 40

/** A point at a share of the whole lane, start to finish. SVG dashes measure a path the same way. */
export function pointAlong(shape: TrackShape, lane: number, share: number): Point {
  const curve = Array.from({ length: SAMPLES + 1 }, (_, i) => pointOn(shape, lane, i / SAMPLES))
  const end = curve[SAMPLES] ?? [0, 0]
  const points: Point[] = [...curve, [shape.finish, end[1]]]
  const lengths = points.slice(1).map(([x, y], i) => Math.hypot(x - (points[i]?.[0] ?? x), y - (points[i]?.[1] ?? y)))
  let left = share * lengths.reduce((sum, length) => sum + length, 0)
  for (const [i, length] of lengths.entries()) {
    const [x1, y1] = points[i] ?? end
    const [x2, y2] = points[i + 1] ?? end
    if (left <= length) return [x1 + ((x2 - x1) * left) / length, y1 + ((y2 - y1) * left) / length]
    left -= length
  }
  return [shape.finish, end[1]]
}
