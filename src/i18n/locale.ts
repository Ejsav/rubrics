export const LOCALES = ['en', 'zh', 'hi', 'es'] as const
export type Locale = (typeof LOCALES)[number]

/** For <html lang> and hreflang. */
export const LOCALE_TAGS: Record<Locale, string> = { en: 'en', zh: 'zh-Hans', hi: 'hi', es: 'es' }

/** Every language under its own name, so people can find theirs from any page. */
export const LOCALE_NAMES: Record<Locale, string> = { en: 'English', zh: '中文', hi: 'हिन्दी', es: 'Español' }

export const isLocale = (text: unknown): text is Locale => LOCALES.some((locale) => locale === text)

/** English lives at the root and the others one folder down, wherever the site itself is hosted. */
const splitPath = (pathname: string): { home: string; locale: Locale } => {
  const folders = pathname.replace(/index\.html$/, '').split('/').filter(Boolean)
  const last = folders.at(-1)
  const locale = isLocale(last) && last !== 'en' ? last : 'en'
  if (locale !== 'en') folders.pop()
  return { home: folders.length ? `/${folders.join('/')}/` : '/', locale }
}

export const localeFromPath = (pathname: string): Locale => splitPath(pathname).locale

/** The same page in another language. */
export const pathFor = (locale: Locale, pathname: string): string =>
  `${splitPath(pathname).home}${locale === 'en' ? '' : `${locale}/`}`

/** From any page back to the folder that holds shared files such as images. */
export const homeFrom = (locale: Locale) => (locale === 'en' ? './' : '../')

/** Relative link between two languages. It works at a domain root, in a folder and without scripts. */
export const linkTo = (target: Locale, from: Locale) => `${homeFrom(from)}${target === 'en' ? '' : `${target}/`}`
