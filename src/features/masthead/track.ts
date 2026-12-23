type Point = readonly [x: number, y: number]

/** A family of lanes that fan out at the start and close up on the straight. Lane 0 is the lime one. */
export type TrackShape = {
  width: number
  height: number
  lanes: readonly number[]
  /** Bezier points for a lane: start, two handles, and where the straight begins. */
  curve: (lane: number) => readonly [Point, Point, Point, Point]
  /** Where the finish lines stand, if there is room for them. */
  finish?: { x: number; y: number; height: number; gap: number; count: number }
}

/** Sits beside the headline on wide screens. */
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
  finish: { x: 592, y: 152, height: 92, gap: 24, count: 8 },
}

/** Runs full width under the introduction on small screens. */
export const BAND: TrackShape = {
  width: 390,
  height: 72,
  lanes: [-2, -1, 0, 1, 2, 3],
  curve: (lane) => {
    const straight = 25 + lane * 8.5
    return [
      [74 + lane * 24, 72],
      [128 + lane * 22, 56 + lane],
      [152 + lane * 16, straight],
      [262 + lane * 5, straight],
    ]
  },
}

export function lanePath(shape: TrackShape, lane: number): string {
  const [start, c1, c2, end] = shape.curve(lane).map((point) => point.join(' '))
  return `M${start} C${c1} ${c2} ${end} H${shape.width}`
}

/** A point along the curved part of the lime lane, from 0 at the start to 1 at the straight. */
export function runnerAt(shape: TrackShape, t: number): Point {
  const [start, c1, c2, end] = shape.curve(0)
  const at = (axis: 0 | 1) =>
    (1 - t) ** 3 * start[axis] + 3 * (1 - t) ** 2 * t * c1[axis] + 3 * (1 - t) * t ** 2 * c2[axis] + t ** 3 * end[axis]
  return [at(0), at(1)]
}
