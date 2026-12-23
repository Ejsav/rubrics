import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { calm } from '../ui/motion.ts'
import { forFile, forScreen, loadCatalog } from './catalogs.ts'
import { type Catalog, en } from './en.ts'
import { type Locale, LOCALE_TAGS, localeFromPath, pathFor } from './locale.ts'

type Language = {
  locale: Locale
  text: Catalog
  /** Changes every word on the page and keeps the run, the reviews and the reader's place. */
  choose: (locale: Locale) => void
}

const LanguageContext = createContext<Language>({ locale: 'en', text: forScreen(en), choose: () => undefined })

export const useLanguage = () => useContext(LanguageContext)
/** All text on the page comes from here. */
export const useText = () => useContext(LanguageContext).text

/** Longer and shorter languages move everything below them. This keeps the part being read where it was. */
function holdPlace(): () => void {
  const middle = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 3)
  // The footer has the same switch, so once it is on screen it stays there.
  const footer = [...document.querySelectorAll('footer')].find((item) => item.getBoundingClientRect().top < window.innerHeight)
  const part = footer ?? middle?.closest('main [id]')
  if (!part || window.scrollY < 80) return () => undefined
  const before = part.getBoundingClientRect().top
  return () => window.scrollBy({ top: part.getBoundingClientRect().top - before, behavior: 'instant' })
}

/** Redraws in one step, with a light sweeping across the page where the browser supports it. */
function redraw(update: () => void) {
  const restorePlace = holdPlace()
  const draw = () => {
    flushSync(update)
    restorePlace()
  }
  if ('startViewTransition' in document && !calm()) {
    // Choosing again before the light has crossed cuts it short. The words are already right by then.
    document.startViewTransition(draw).ready.catch(() => undefined)
  } else draw()
}

type Props = { locale: Locale; text: Catalog; children: ReactNode }

export function LanguageProvider({ locale: first, text: firstText, children }: Props) {
  const [language, setLanguage] = useState({ locale: first, text: firstText })
  const wanted = useRef(first)

  const show = useCallback(async (locale: Locale, address?: string) => {
    wanted.current = locale
    const catalog = await loadCatalog(locale)
    // Someone may have picked another language while this one was loading.
    if (wanted.current !== locale) return
    if (address) window.history.pushState(null, '', address)
    redraw(() => setLanguage({ locale, text: forScreen(catalog) }))
  }, [])

  const choose = useCallback(
    (locale: Locale) => {
      if (locale === wanted.current) return
      const { pathname, search, hash } = window.location
      const address = `${pathFor(locale, pathname)}${search}${hash}`
      // Every language is also a page of its own, so a failed download can fall back to opening it.
      show(locale, address).catch(() => window.location.assign(address))
    },
    [show],
  )

  // Back and Forward move between languages too.
  useEffect(() => {
    const follow = () => {
      const locale = localeFromPath(window.location.pathname)
      if (locale !== wanted.current) show(locale).catch(() => window.location.reload())
    }
    window.addEventListener('popstate', follow)
    return () => window.removeEventListener('popstate', follow)
  }, [show])

  const { locale, text } = language
  useEffect(() => {
    document.documentElement.lang = LOCALE_TAGS[locale]
    document.title = forFile(text.meta.title)
    document.querySelector('meta[name="description"]')?.setAttribute('content', forFile(text.meta.description))
  }, [locale, text])

  const value = useMemo(() => ({ locale, text, choose }), [locale, text, choose])
  return <LanguageContext value={value}>{children}</LanguageContext>
}
