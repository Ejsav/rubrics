import './styles/tokens.css'
import './styles/base.css'
import './styles/print.css'
import { StrictMode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { App, wantsSheet } from './App.tsx'
import { decodeScenario } from './state/shareLink.ts'

const root = document.getElementById('root')
if (!root) throw new Error('The page is missing its root element.')

const { search } = window.location
const sheet = wantsSheet(search)
const page = (
  <StrictMode>
    <App sheet={sheet} />
  </StrictMode>
)

// The build writes the starting example into the HTML. Links that ask for anything else render from scratch.
if (root.hasChildNodes() && !sheet && decodeScenario(search).kind === 'none') hydrateRoot(root, page)
else {
  // Drawn in one go, so the class from public/opening.js can come off right after.
  flushSync(() => createRoot(root).render(page))
  document.documentElement.classList.remove('opening')
}
