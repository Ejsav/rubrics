import './styles/tokens.css'
import './styles/base.css'
import './styles/print.css'
import { StrictMode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { App, wantsSheet } from './App.tsx'
import { forScreen, loadCatalog } from './i18n/catalogs.ts'
import { localeFromPath } from './i18n/locale.ts'
import { decodeScenario } from './state/shareLink.ts'

async function start(root: HTMLElement) {
  const { pathname, search } = window.location
  const locale = localeFromPath(pathname)
  const text = forScreen(await loadCatalog(locale))
  const sheet = wantsSheet(search)
  const page = (
    <StrictMode>
      <App locale={locale} text={text} sheet={sheet} />
    </StrictMode>
  )

  // The build writes the starting example into the HTML. Links that ask for anything else render from scratch.
  if (root.hasChildNodes() && !sheet && decodeScenario(search).kind === 'none') hydrateRoot(root, page)
  else {
    // Drawn in one go, so the class from public/opening.js can come off right after.
    flushSync(() => createRoot(root).render(page))
    document.documentElement.classList.remove('opening')
  }
}

const root = document.getElementById('root')
if (!root) throw new Error('The page is missing its root element.')
void start(root)
