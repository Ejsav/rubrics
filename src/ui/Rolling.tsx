import { useState } from 'react'
import { formatScore } from '../domain/rubric.ts'
import styles from './Rolling.module.css'

type Props = {
  value: number
  /** What to roll from the first time. Leave it out to start still. */
  from?: number
  className?: string | undefined
  'aria-hidden'?: 'true'
  'data-testid'?: string
}

/**
 * A number whose digits roll like a scoreboard when it changes.
 * The page always holds the real value. Only the old digits, drawn beside it by CSS, are for show.
 */
export function Rolling({ value, from = value, className = '', ...rest }: Props) {
  const [last, setLast] = useState({ from, to: value })
  if (last.to !== value) setLast({ from: last.to, to: value })

  const digits = Array.from(formatScore(value))
  const before = Array.from(formatScore(last.from))
  const falling = value < last.from
  return (
    <span className={`${styles.number} ${className}`} data-falling={falling || undefined} {...rest}>
      {digits.map((digit, i) => {
        // Line the numbers up from the right, the way columns of digits line up.
        const old = before[before.length - digits.length + i] ?? ''
        return (
          <span key={`${last.from}>${value}/${i}`} className={styles.digit} data-from={old === digit ? undefined : old}>
            {digit}
          </span>
        )
      })}
    </span>
  )
}
