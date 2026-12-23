import type { ReactNode } from 'react'
import { useText } from '../i18n/language.tsx'
import { bySentence } from '../i18n/rich.tsx'
import { usePlay } from './motion.ts'
import styles from './StepHead.module.css'
import { type StepId, STEPS } from './steps.ts'

type Props = {
  step: StepId
  title: string
  /** Short sentences that anyone can follow. Each one gets its own line. */
  line: string
  /** The exact version, for readers who want it. */
  more?: string
  /** A picture of the idea. The words beside it say the same, so it stays out of the reading order. */
  figure: ReactNode
}

/** Every step opens the same way: its number, a picture, a plain title and one short sentence. */
export function StepHead({ step, title, line, more, figure }: Props) {
  const text = useText()
  const number = STEPS.indexOf(step) + 1
  const play = usePlay<HTMLElement>(0.45)
  return (
    <header ref={play} className={styles.head}>
      <StepMark number={number}>{text.step(number, STEPS.length)}</StepMark>
      <div className={styles.words}>
        <h2 id={`${step}-title`}>{title}</h2>
        <p className={`${styles.line} phrases`}>{bySentence(line)}</p>
        {more && <p className={`${styles.more} phrases`}>{more}</p>}
      </div>
      <div className={styles.figure} aria-hidden="true">
        {figure}
      </div>
    </header>
  )
}

/** A painted lane number at the start of its line. */
export function StepMark({ number, children }: { number: number; children: ReactNode }) {
  return (
    <p className={styles.mark} style={{ ['--done' as string]: number / STEPS.length }}>
      <span className={styles.number} aria-hidden="true">
        {number}
      </span>
      <span>{children}</span>
      <i className={styles.lane} aria-hidden="true" />
    </p>
  )
}
