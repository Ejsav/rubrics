import { CORNER, lanePath, pointOn } from './track.ts'
import styles from './Track.module.css'

/** The masthead of the printed sheet. It stretches to fill its box while the strokes keep their weight. */
export function Track({ className }: { className?: string | undefined }) {
  const [x, y] = pointOn(CORNER, 0, 0.46)
  const point = `M${x.toFixed(2)} ${y.toFixed(2)}h.01`
  return (
    <svg
      className={`${styles.track} ${className ?? ''}`}
      viewBox={`0 0 ${CORNER.width} ${CORNER.height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      {CORNER.lanes.map((lane) => (
        <path key={lane} d={lanePath(CORNER, lane)} className={lane === 0 ? styles.lime : styles.lane} />
      ))}
      <path d={point} className={styles.gap} strokeWidth={23} />
      <path d={point} className={styles.runner} strokeWidth={11} />
    </svg>
  )
}
