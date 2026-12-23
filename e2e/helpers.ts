import { readFile } from 'node:fs/promises'
import { type Download, expect, type Page, test as base } from '@playwright/test'
import { loadCatalog } from '../src/i18n/catalogs.ts'
import { type Catalog, en } from '../src/i18n/en.ts'
import { linkTo, type Locale } from '../src/i18n/locale.ts'

type Options = {
  /** The language of the page. Choose another one with `test.use({ language: 'es' })`. */
  language: Locale
}
type Fixtures = {
  /** Everything the page says in that language, so a test can look for a button by its name. */
  text: Catalog
  /** Where the page in that language lives. */
  home: string
  quiet: undefined
}

/** Every test also fails on a console error, a blocked resource or a request to another host. */
export const test = base.extend<Options & Fixtures>({
  language: ['en', { option: true }],
  text: async ({ language }, use) => use(await loadCatalog(language)),
  home: async ({ language }, use) => use(linkTo(language, 'en')),
  quiet: [
    async ({ page, baseURL }, use) => {
      const problems: string[] = []
      page.on('console', (message) => {
        if (message.type() === 'error') problems.push(message.text())
      })
      page.on('pageerror', (error) => problems.push(String(error)))
      page.on('request', (request) => {
        const url = request.url()
        if (!url.startsWith(baseURL ?? '') && !/^(data|blob):/.test(url)) problems.push(`Request to ${url}`)
      })
      await use(undefined)
      expect(problems).toEqual([])
    },
    { auto: true },
  ],
})

export { expect }

export const lab = (page: Page, text: Catalog = en) => {
  const settings = page.getByRole('group', { name: text.lab.settings })
  return {
    settings,
    net: page.getByTestId('net'),
    bench: page.locator('#bench'),
    /** The two big buttons above the timeline: 0 is Monday, 5 is Saturday. */
    day: (day: 0 | 5) => page.locator('#bench').getByRole('radio', { name: text.day(day) }),
    anyDay: settings.getByLabel(text.lab.day),
    start: settings.getByLabel(text.lab.start),
    length: settings.getByLabel(text.lab.length),
    early: settings.getByRole('switch'),
  }
}

export const MONDAY = 0
export const SATURDAY = 5

type Status = keyof Catalog['status']

export const reviewRow = (page: Page, id: string, text: Catalog = en) => {
  const row = page.locator(`#review-${id}`)
  const choice = (status: Status) => row.getByRole('radio', { name: text.status[status], exact: true })
  return { row, choice, choose: (status: Status) => choice(status).check(), note: row.getByRole('textbox') }
}

/** Opens one of the rows under "Look closer". */
export async function openCloser(page: Page, id: 'points' | 'week' | 'cases' | 'words') {
  await page.locator(`#${id} > summary`).click()
  await expect(page.locator(`#${id}`)).toHaveAttribute('open')
}

/** Opens every part of the page that starts closed, so a check can cover all of it. */
export async function openEverything(page: Page, text: Catalog = en) {
  await page.getByRole('button', { name: text.compare.openAll }).click()
  await page.getByRole('radio', { name: text.agreement.simulated }).check()
  await page.evaluate(() => {
    for (const details of document.querySelectorAll('details')) details.open = true
  })
}

export async function textOf(download: Download): Promise<string> {
  return readFile(await download.path(), 'utf8')
}

export async function saveFrom(page: Page, name: string | RegExp, scope = page.locator('body')): Promise<Download> {
  const [download] = await Promise.all([page.waitForEvent('download'), scope.getByRole('button', { name }).click()])
  return download
}

/** Width and height sit at fixed places in every PNG header. */
export const sizeOfPng = (png: Buffer) => [png.readUInt32BE(16), png.readUInt32BE(20)]
