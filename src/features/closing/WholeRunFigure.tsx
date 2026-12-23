import type { CSSProperties } from 'react'
import { STARTING_EXAMPLE } from '../../domain/scenario.ts'
import { toMinutes } from '../../domain/time.ts'
import { useText } from '../../i18n/language.tsx'
import { Hatch } from '../../ui/Hatch.tsx'
import { Icon } from '../../ui/Icon.tsx'
import styles from './WholeRunFigure.module.css'

const HOUR = 60
const START = toMinutes(STARTING_EXAMPLE.start)
const WORK = 9 * HOUR
/** The hour around the example: 8:30 to 9:30. */
const at = (minute: number) => `${((minute - (WORK - HOUR / 2)) / HOUR) * 100}%`

/** The same run checked twice. Looking only at the start misses the part that runs into work. */
export function WholeRunFigure() {
  const { learned, lab, time } = useText()
  return (
    <div className={styles.figure}>
      {[
        { kind: 'start', title: learned.figure.start },
        { kind: 'whole', title: learned.figure.whole },
      ].map(({ kind, title }) => (
        <div key={kind} data-kind={kind}>
          <p>{title}</p>
          <div className={styles.plot}>
            <span className={styles.work} style={{ left: at(WORK) }}>
              {lab.work.name}
            </span>
            <span
              className={styles.run}
              style={
                {
                  left: at(START),
                  width: `${(STARTING_EXAMPLE.minutes / HOUR) * 100}%`,
                  '--conflict': `${((WORK - START) / STARTING_EXAMPLE.minutes) * 100}%`,
                } as CSSProperties
              }
            >
              {kind === 'whole' && (
                <span className={styles.conflict}>
                  <Hatch color="var(--salmon)" ground="var(--green)" />
                </span>
              )}
              <i className={styles.light} />
            </span>
            {kind === 'start' && <span className={styles.pin} style={{ left: at(START) }} />}
            <span className={styles.clock} style={{ right: `calc(100% - ${at(START)})` }}>
              {time(START)}
            </span>
            <span className={styles.answer}>
              <Icon name={kind === 'start' ? 'check' : 'cross'} size={26} />
            </span>
          </div>
        </div>
      ))}
    </div>
  )
}
