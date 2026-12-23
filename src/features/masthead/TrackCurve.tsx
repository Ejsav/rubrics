import { BAND, CORNER, lanePath, runnerAt, type TrackShape } from './track.ts'
import styles from './TrackCurve.module.css'

/** The masthead signature: a track with a runner that moves along it as the score changes. */
export function TrackCurve({ progress }: { progress: number }) {
  return (
    <>
      <Track shape={CORNER} progress={progress} className={styles.corner} dot={20} />
      <Track shape={BAND} progress={progress} className={styles.band} dot={14} />
    </>
  )
}

type TrackProps = { shape: TrackShape; progress: number; dot: number; className: string | undefined }

/** Stretches to fill its box. Strokes keep their weight, so the runner is a round-capped point, not a circle. */
export function Track({ shape, progress, dot, className }: TrackProps) {
  const [x, y] = runnerAt(shape, progress)
  const { finish } = shape
  const point = `M${x.toFixed(2)} ${y.toFixed(2)}h.01`
  return (
    <svg
      className={`${styles.track} ${className ?? ''}`}
      viewBox={`0 0 ${shape.width} ${shape.height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      {shape.lanes.map((lane) => (
        <path key={lane} d={lanePath(shape, lane)} className={lane === 0 ? styles.lime : styles.lane} />
      ))}
      {finish &&
        Array.from({ length: finish.count }, (_, line) => (
          <path key={line} className={styles.finish} d={`M${finish.x + line * finish.gap} ${finish.y}v${finish.height}`} />
        ))}
      <path d={point} className={styles.gap} strokeWidth={dot + 12} />
      <path d={point} className={styles.runner} strokeWidth={dot} />
    </svg>
  )
}
