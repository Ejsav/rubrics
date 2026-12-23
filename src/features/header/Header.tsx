import { useText } from '../../i18n/language.tsx'
import { STEPS } from '../../ui/steps.ts'
import styles from './Header.module.css'
import { LanguageMenu } from './LanguageMenu.tsx'
import { useActiveStep } from './useActiveStep.ts'

/** The brand, a map of the five steps, and the language switch. The map stays in view while the page scrolls. */
export function Header() {
  const text = useText()
  const active = useActiveStep()
  return (
    <header className={`dark no-print ${styles.header}`}>
      <div className={`wrap ${styles.bar}`}>
        <a className={styles.brand} href="#lab" translate="no">
          5K Rubric Lab
        </a>
        <nav className={styles.course} aria-label={text.header.steps}>
          <ol style={{ ['--at' as string]: STEPS.indexOf(active) }}>
            {STEPS.map((step, i) => {
              const { name, short } = text.steps[step]
              return (
                <li key={step}>
                  <a href={`#${step}`} aria-current={step === active ? 'step' : undefined}>
                    <span className={styles.number}>{i + 1}</span>{' '}
                    <span className={styles.name}>{name}</span>
                    <span className={styles.short}>{short}</span>
                  </a>
                </li>
              )
            })}
          </ol>
        </nav>
        <LanguageMenu />
      </div>
    </header>
  )
}
