import { sessionSpan } from '../../domain/explain.ts'
import type { Example } from '../../domain/scenario.ts'
import { DAY_MINUTES } from '../../domain/time.ts'
import { conflictsFor, place, type Span, viewFor, zonesWithin } from '../../domain/timeline.ts'
import { Hatch } from '../../ui/Hatch.tsx'
import styles from './SlotStrip.module.css'

/** The main timeline at a glance: the run, the shaded windows and any conflict. */
export function SlotStrip({ example }: { example: Example }) {
  const session = sessionSpan(example)
  const view = viewFor(session)
  const box = (span: Span) => {
    const left = place(span.from, view)
    return { left: `${left.toFixed(2)}%`, width: `${(place(span.to, view) - left).toFixed(2)}%` }
  }
  return (
    <div className={styles.strip} aria-hidden="true">
      {zonesWithin(example.day, view).map((zone) => (
        <span key={`${zone.kind}${zone.offset}`} className={styles.zone} data-kind={zone.kind} style={box(zone)} />
      ))}
      {view.from < DAY_MINUTES && view.to > DAY_MINUTES && (
        <span className={styles.midnight} style={{ left: `${place(DAY_MINUTES, view).toFixed(2)}%` }} />
      )}
      <span className={styles.run} style={box(session)} />
      {conflictsFor(example.day, session).map((zone) => (
        <span key={`${zone.kind}${zone.offset}`} className={styles.conflict} style={box(zone)}>
          <Hatch color="var(--salmon)" ground="var(--green)" gap={6} angle={zone.kind === 'work' ? 45 : 135} />
        </span>
      ))}
    </div>
  )
}
