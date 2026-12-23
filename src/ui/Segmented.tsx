import { type ReactNode, useId } from 'react'
import styles from './Segmented.module.css'

type Option<T extends string> = {
  value: T
  label: ReactNode
  /** Color of the option once it is selected. */
  tone?: 'good' | 'bad' | 'quiet'
}

type Props<T extends string> = {
  /** Read out before the options. Hidden, so give sighted users a visible cue nearby. */
  legend: string
  options: readonly Option<T>[]
  /** Null when no option applies. */
  value: T | null
  onChange: (value: T) => void
  /** Chips stand apart and wrap. Use them when the options do not fit on one line. */
  look?: 'joined' | 'chips'
  className?: string | undefined
}

/** A row of native radio buttons, so arrow keys and screen readers work without extra code. */
export function Segmented<T extends string>(props: Props<T>) {
  const { legend, options, value, onChange, look = 'joined', className = '' } = props
  const name = useId()
  return (
    <fieldset className={className}>
      <legend className="sr-only">{legend}</legend>
      <div className={styles[look]}>
        {options.map((option) => (
          <label key={option.value} className={styles.option} data-tone={option.tone}>
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
