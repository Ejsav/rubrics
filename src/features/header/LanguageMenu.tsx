import { type MouseEvent, useId, useRef } from 'react'
import { useLanguage } from '../../i18n/language.tsx'
import { linkTo, type Locale, LOCALE_NAMES, LOCALE_TAGS, LOCALES } from '../../i18n/locale.ts'
import { Icon } from '../../ui/Icon.tsx'
import styles from './LanguageMenu.module.css'

/** Real links to real pages, so they work without scripts and can be opened in a new tab. */
export function LanguageLinks({ onChosen }: { onChosen?: () => void }) {
  const { locale: current, text, choose } = useLanguage()

  const pick = (event: MouseEvent, locale: Locale) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
    event.preventDefault()
    onChosen?.()
    choose(locale)
  }

  return (
    <ul className={styles.list}>
      {LOCALES.map((locale) => (
        <li key={locale}>
          <a
            href={linkTo(locale, current)}
            lang={LOCALE_TAGS[locale]}
            hrefLang={LOCALE_TAGS[locale]}
            aria-current={locale === current ? 'true' : undefined}
            onClick={(event) => pick(event, locale)}
          >
            <b>{LOCALE_NAMES[locale]}</b>
            {locale !== current && <span lang={LOCALE_TAGS[current]}>{text.header.languages[locale]}</span>}
            <Icon name="check" size={20} className={styles.check} />
          </a>
        </li>
      ))}
    </ul>
  )
}

export function LanguageMenu() {
  const { locale, text } = useLanguage()
  const id = useId()
  const menu = useRef<HTMLDivElement>(null)
  const label = `${text.header.language}: ${LOCALE_NAMES[locale]}`
  return (
    <div className={styles.menu}>
      <button type="button" className={styles.button} popoverTarget={id} aria-label={label}>
        <Icon name="globe" size={20} />
        <span lang={LOCALE_TAGS[locale]}>{LOCALE_NAMES[locale]}</span>
      </button>
      {/* A native popover closes on Escape or a click outside, and gives focus back to the button. */}
      <div ref={menu} id={id} popover="auto" className={`dark ${styles.popover}`}>
        <LanguageLinks onChosen={() => menu.current?.hidePopover()} />
      </div>
    </div>
  )
}
