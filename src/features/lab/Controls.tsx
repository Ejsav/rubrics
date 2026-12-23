import { useId } from 'react'
import { LENGTH_LIMITS, parseMinutes } from '../../domain/scenario.ts'
import { DAYS } from '../../domain/time.ts'
import type { ScenarioControls } from '../../state/useScenario.ts'
import styles from './Controls.module.css'

const clampLength = (minutes: number) => String(Math.min(LENGTH_LIMITS.max, Math.max(LENGTH_LIMITS.min, minutes)))

export function Controls({ scenario }: { scenario: ScenarioControls }) {
  const { input, errors, change } = scenario
  const id = useId()
  const length = parseMinutes(input.minutes)

  return (
    <div className={styles.controls} role="group" aria-label="Run settings">
      <div className={styles.field}>
        <label htmlFor={`${id}day`}>Day</label>
        <select id={`${id}day`} value={input.day} onChange={(event) => change({ day: Number(event.target.value) })}>
          {DAYS.map((name, day) => (
            <option key={name} value={day}>
              {name}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.field}>
        <label htmlFor={`${id}start`}>Start time</label>
        <input
          id={`${id}start`}
          type="time"
          required
          value={input.start}
          aria-invalid={errors.start !== null}
          aria-describedby={errors.start ? `${id}start-error` : undefined}
          onChange={(event) => change({ start: event.target.value })}
        />
        {errors.start && (
          <p id={`${id}start-error`} className={styles.error}>
            {errors.start}
          </p>
        )}
      </div>

      <div className={styles.field}>
        <label htmlFor={`${id}length`}>Length in minutes</label>
        <div className={styles.stepper} data-invalid={errors.minutes !== null || undefined}>
          <button
            type="button"
            aria-label="One minute shorter"
            disabled={length === null || length <= LENGTH_LIMITS.min}
            onClick={() => change({ minutes: clampLength((length ?? 0) - 1) })}
          >
            <Glyph d="M3 8h10" />
          </button>
          <input
            id={`${id}length`}
            type="number"
            inputMode="numeric"
            required
            min={LENGTH_LIMITS.min}
            max={LENGTH_LIMITS.max}
            step={1}
            value={input.minutes}
            aria-invalid={errors.minutes !== null}
            aria-describedby={errors.minutes ? `${id}length-error` : undefined}
            onChange={(event) => change({ minutes: event.target.value })}
          />
          <button
            type="button"
            aria-label="One minute longer"
            disabled={length === null || length >= LENGTH_LIMITS.max}
            onClick={() => change({ minutes: clampLength((length ?? 0) + 1) })}
          >
            <Glyph d="M3 8h10M8 3v10" />
          </button>
        </div>
        {errors.minutes && (
          <p id={`${id}length-error`} className={styles.error}>
            {errors.minutes}
          </p>
        )}
      </div>

      <label className={styles.toggle}>
        <input
          type="checkbox"
          role="switch"
          checked={input.early5k}
          onChange={(event) => change({ early5k: event.target.checked })}
        />
        <span>
          Early 5K <small>elsewhere in the sample plan</small>
        </span>
      </label>
    </div>
  )
}

const Glyph = ({ d }: { d: string }) => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d={d} />
  </svg>
)
