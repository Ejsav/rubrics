// Draws the images that ship with the site from the site itself, so they can never
// disagree with the rubric. Run it after `npm run build`; it updates public/ and dist/.
import { copyFile, mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { preview } from 'vite'

const root = new URL('../', import.meta.url)
const path = (name) => fileURLToPath(new URL(name, root))

const server = await preview({ root: path('.'), preview: { port: 4199, strictPort: true, host: '127.0.0.1' }, logLevel: 'warn' })
const browser = await chromium.launch()

/** A page at twice the CSS resolution, with the web fonts ready. */
async function open(search, viewport, deviceScaleFactor = 2) {
  const page = await browser.newPage({ viewport, deviceScaleFactor })
  await page.goto(`http://127.0.0.1:4199/${search}`)
  await page.evaluate(() => document.fonts.ready)
  return page
}

async function sheet() {
  const page = await open('?view=sheet', { width: 1240, height: 940 })
  await page.locator('#sheet').screenshot({ path: path('public/5k-rubric-sheet-2400x1600.png') })
}

async function socialPreview() {
  const page = await open('', { width: 1280, height: 900 })
  await page.getByRole('button', { name: 'Export slide' }).click()
  await page.getByRole('radio', { name: 'Link card' }).check()
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download PNG' }).click(),
  ])
  await file.saveAs(path('public/social-preview.png'))
}

async function touchIcon() {
  const page = await open('favicon.svg', { width: 180, height: 180 }, 1)
  // Phones round the corners themselves.
  await page.evaluate(() => document.querySelector('rect').removeAttribute('rx'))
  await page.screenshot({ path: path('public/apple-touch-icon.png') })
}

try {
  await mkdir(path('public'), { recursive: true })
  await Promise.all([sheet(), socialPreview(), touchIcon()])
  for (const name of ['5k-rubric-sheet-2400x1600.png', 'social-preview.png', 'apple-touch-icon.png']) {
    await copyFile(path(`public/${name}`), path(`dist/${name}`))
    console.log(`Wrote public/${name}`)
  }
} finally {
  await browser.close()
  await server.close()
}
