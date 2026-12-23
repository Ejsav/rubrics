import { useId } from 'react'
import { LENGTH_LIMITS, parseMinutes } from '../../domain/scenario.ts'
import { DAYS, toMinutes } from '../../domain/time.ts'
import { useText } from '../../i18n/language.tsx'
import type { ScenarioControls } from '../../state/useScenario.ts'
import { Icon } from '../../ui/Icon.tsx'
import styles from './Controls.module.css'

const clampLength = (minutes: number) => String(Math.min(LENGTH_LIMITS.max, Math.max(LENGTH_LIMITS.min, minutes)))

export function Controls({ scenario }: { scenario: ScenarioControls }) {
  const { input, errors, change } = scenario
  const text = useText()
  const { lab } = text
  const id = useId()
  const length = parseMinutes(input.minutes)

  return (
    <div className={styles.controls} role="group" aria-label={lab.settings}>
      <div className={styles.field}>
        <label htmlFor={`${id}day`}>{lab.day}</label>
        <select id={`${id}day`} value={input.day} onChange={(event) => change({ day: Number(event.target.value) }, 'full')}>
          {DAYS.map((day) => (
            <option key={day} value={day}>
              {text.day(day)}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.field}>
        <label htmlFor={`${id}start`}>{lab.start}</label>
        <div className={styles.clock} data-set={!errors.start || undefined}>
          <input
            id={`${id}start`}
            type="time"
            required
            value={input.start}
            aria-invalid={errors.start}
            aria-describedby={errors.start ? `${id}start-error` : undefined}
            onChange={(event) => change({ start: event.target.value })}
          />
          {/* A browser writes the time in its own language. This says it in the page's, until someone edits it. */}
          {!errors.start && <span aria-hidden="true">{text.time(toMinutes(input.start))}</span>}
        </div>
        {errors.start && (
          <p id={`${id}start-error`} className={styles.error}>
            {lab.startError}
          </p>
        )}
      </div>

      <div className={styles.field}>
        <label htmlFor={`${id}length`}>{lab.length}</label>
        <div className={styles.stepper} data-invalid={errors.minutes || undefined}>
          <button
            type="button"
            aria-label={lab.shorter}
            disabled={length === null || length <= LENGTH_LIMITS.min}
            onClick={() => change({ minutes: clampLength((length ?? 0) - 1) })}
          >
            <Icon name="minus" size={20} />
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
            aria-invalid={errors.minutes}
            aria-describedby={errors.minutes ? `${id}length-error` : undefined}
            onChange={(event) => change({ minutes: event.target.value })}
          />
          <button
            type="button"
            aria-label={lab.longer}
            disabled={length === null || length >= LENGTH_LIMITS.max}
            onClick={() => change({ minutes: clampLength((length ?? 0) + 1) })}
          >
            <Icon name="plus" size={20} />
          </button>
        </div>
        {errors.minutes && (
          <p id={`${id}length-error`} className={styles.error}>
            {lab.lengthError(LENGTH_LIMITS.min, LENGTH_LIMITS.max)}
          </p>
        )}
      </div>

      <label className={styles.toggle}>
        <input
          type="checkbox"
          role="switch"
          checked={input.early5k}
          onChange={(event) => change({ early5k: event.target.checked }, 'full')}
        />
        <span>
          <span>{lab.early}</span> <small>{lab.earlyNote}</small>
        </span>
      </label>
    </div>
  )
}
