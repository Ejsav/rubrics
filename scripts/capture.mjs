// Draws the images that ship with the site from the site itself, so they can never
// disagree with the rubric. Run it after `npm run build`; it updates public/ and dist/.
import { copyFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { preview } from 'vite'
import { fileName, linkTo, loadCatalog, LOCALES } from '../node_modules/.tmp/ssr/entry-server.js'

const root = new URL('../', import.meta.url)
const path = (name) => fileURLToPath(new URL(name, root))

const server = await preview({ root: path('.'), preview: { port: 4199, strictPort: true, host: '127.0.0.1' }, logLevel: 'warn' })
const browser = await chromium.launch()

/** A page at twice the CSS resolution, with the web fonts ready. */
async function open(address, viewport, deviceScaleFactor = 2) {
  const page = await browser.newPage({ viewport, deviceScaleFactor })
  await page.goto(new URL(address, 'http://127.0.0.1:4199/').href)
  await page.evaluate(() => document.fonts.ready)
  return page
}

async function keep(name, draw) {
  await draw(path(`public/${name}`))
  await copyFile(path(`public/${name}`), path(`dist/${name}`))
  console.log(`Wrote public/${name}`)
}

async function sheet(locale) {
  const page = await open(`${linkTo(locale, 'en')}?view=sheet`, { width: 1240, height: 940 })
  await keep(fileName('5k-rubric-sheet-2400x1600', 'png', locale), (file) => page.locator('#sheet').screenshot({ path: file }))
  await page.close()
}

async function socialPreview(locale) {
  const { lab, slide } = await loadCatalog(locale)
  const page = await open(linkTo(locale, 'en'), { width: 1280, height: 900 })
  await page.getByRole('button', { name: lab.slide }).click()
  await page.getByRole('radio', { name: slide.formats.social }).check()
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: slide.save }).click()])
  await keep(fileName('social-preview', 'png', locale), (to) => file.saveAs(to))
  await page.close()
}

async function touchIcon() {
  const page = await open('favicon.svg', { width: 180, height: 180 }, 1)
  // Phones round the corners themselves.
  await page.evaluate(() => document.querySelector('rect').removeAttribute('rx'))
  await keep('apple-touch-icon.png', (file) => page.screenshot({ path: file }))
}

try {
  await touchIcon()
  for (const locale of LOCALES) await Promise.all([sheet(locale), socialPreview(locale)])
} finally {
  await browser.close()
  await server.close()
}
