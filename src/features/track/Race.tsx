import type { CSSProperties } from 'react'
import { RULES } from '../../domain/rubric.ts'
import { lanePath, pointAlong, RACE, RACE_BAND, type TrackShape } from './track.ts'
import styles from './Race.module.css'

/** How far a light gets on a lane whose rule cost points. */
const STOP = 0.44

/** Just short of the end, where rounding could put a light past the last point and drop it. */
const HOME = 0.999

/** Fractions of a second that make 14 lights finish like a race and not like a curtain. */
const LEAD = [3, 9, 1, 7, 12, 5, 10, 2, 8, 4, 13, 6, 11, 0]

type Props = {
  /** Rules that cost points on this run. Without a score there is no list, and no light sets off. */
  lost: readonly string[] | undefined
}

/**
 * The score as a race: one lane and one light for each rule. A light that stops short of the finish
 * is a rule that cost points. The rules beside the timeline say the same in words.
 */
export function Race({ lost }: Props) {
  return (
    <div className={styles.race} aria-hidden="true">
      <Lanes shape={RACE} lost={lost} className={styles.wide} />
      <Lanes shape={RACE_BAND} lost={lost} className={styles.band} />
    </div>
  )
}

function Lanes({ shape, lost, className }: Props & { shape: TrackShape; className: string | undefined }) {
  const first = shape.curve(0)[3][1]
  const last = shape.curve(shape.lanes.length - 1)[3][1]
  const gap = (last - first) / (shape.lanes.length - 1)
  const finish = `M${shape.finish} ${first - gap}V${last + gap}`
  return (
    <svg
      className={`${styles.lanes} ${className ?? ''}`}
      viewBox={`0 0 ${shape.width} ${shape.height}`}
      preserveAspectRatio="xMaxYMax meet"
      focusable="false"
    >
      {shape.lanes.map((lane) => (
        <path key={lane} className={styles.lane} d={lanePath(shape, lane)} />
      ))}
      <path className={styles.finish} d={finish} />
      {lost &&
        RULES.map(({ id }, lane) => {
          const stopped = lost.includes(id)
          // Every path has a length of 1, so where a light stands is a plain fraction.
          const path = { d: lanePath(shape, lane, shape.finish), pathLength: 1 }
          const [x, y] = pointAlong(shape, lane, STOP)
          return (
            <g
              key={id}
              className={styles.runner}
              data-stopped={stopped || undefined}
              style={{ '--at': stopped ? STOP : HOME, '--lead': LEAD[lane] } as CSSProperties}
            >
              <path className={styles.trail} {...path} />
              <path className={styles.light} {...path} />
              {stopped && (
                <text className={`${styles.label} id`} x={x} y={y - 14}>
                  {id}
                </text>
              )}
            </g>
          )
        })}
    </svg>
  )
}
