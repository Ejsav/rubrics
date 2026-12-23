import { StrictMode } from 'react'
import { renderToString } from 'react-dom/server'
import { App } from './App.tsx'
import { forFile, forScreen, loadCatalog } from './i18n/catalogs.ts'
import type { Locale } from './i18n/locale.ts'

export { fileName } from './exports/download.ts'
export { loadCatalog } from './i18n/catalogs.ts'
export { homeFrom, linkTo, LOCALE_TAGS, LOCALES } from './i18n/locale.ts'

/** Used once, at build time. See scripts/prerender.mjs. */
export async function render(locale: Locale) {
  const catalog = await loadCatalog(locale)
  const html = renderToString(
    <StrictMode>
      <App locale={locale} text={forScreen(catalog)} />
    </StrictMode>,
  )
  const meta = Object.fromEntries(Object.entries(catalog.meta).map(([name, words]) => [name, forFile(words)]))
  return { html, meta: meta as typeof catalog.meta }
}
