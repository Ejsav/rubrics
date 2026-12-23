import { formatScore, TOTALS } from '../../domain/rubric.ts'
import styles from './RangeBar.module.css'

type Props = { net: number; low: number; high: number }

const { floor, available } = TOTALS
const at = (points: number) => `${(((points - floor) / (available - floor)) * 100).toFixed(2)}%`

/** Where the score can still land. The band closes in on the marker as rows are decided. */
export function RangeBar({ net, low, high }: Props) {
  return (
    <div className={styles.bar} aria-hidden="true">
      <div className={styles.track}>
        <span className={styles.band} style={{ left: at(low), right: `calc(100% - ${at(high)})` }} />
        <span className={styles.zero} style={{ left: at(0) }} />
        <span className={styles.marker} style={{ left: at(net) }} />
      </div>
      <div className={`${styles.scale} figures`}>
        <span>{formatScore(floor)}</span>
        <span style={{ left: at(0) }}>0</span>
        <span>{available}</span>
      </div>
    </div>
  )
}
