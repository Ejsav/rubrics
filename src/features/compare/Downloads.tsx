import { rubricCsv } from '../../exports/csv.ts'
import { download, fileName } from '../../exports/download.ts'
import { useLanguage } from '../../i18n/language.tsx'
import { Button, LinkButton } from '../../ui/Button.tsx'
import styles from './Downloads.module.css'

/** Ways to take the rubric along, in the language on screen. */
export function Downloads({ print = false, className = '' }: { print?: boolean; className?: string | undefined }) {
  const { locale, text } = useLanguage()
  const { compare } = text
  return (
    <div className={`no-print ${styles.downloads} ${className}`}>
      <LinkButton href="?view=sheet" target="_blank">
        <span>{compare.sheet}</span>
        <span className="sr-only">{`, ${compare.newTab}`}</span>
      </LinkButton>
      <Button onClick={() => download(fileName('5k-rubric', 'csv', locale), rubricCsv(text), 'text/csv')}>{compare.csv}</Button>
      {print && <Button onClick={() => window.print()}>{compare.print}</Button>}
    </div>
  )
}
