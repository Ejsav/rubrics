import { readFile } from 'node:fs/promises'
import { type Download, expect, type Page, test as base } from '@playwright/test'

/** Every test also fails on a console error, a blocked resource or a request to another host. */
export const test = base.extend<{ quiet: undefined }>({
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

export const lab = (page: Page) => {
  const settings = page.getByRole('group', { name: 'Run settings' })
  return {
    settings,
    net: page.getByTestId('net'),
    bench: page.locator('#bench'),
    day: (name: 'Monday' | 'Saturday') => page.getByRole('radio', { name: new RegExp(`^${name}`) }),
    anyDay: settings.getByLabel('Day'),
    start: settings.getByLabel('Start time'),
    length: settings.getByLabel('Length in minutes'),
    early: settings.getByRole('switch', { name: /Early 5K/ }),
  }
}

export const reviewRow = (page: Page, id: string) => {
  const row = page.locator(`#review-${id}`)
  return {
    row,
    choose: (name: 'Met' | 'Missed' | 'Triggered' | 'Clear' | 'Unreviewed') => row.getByRole('radio', { name, exact: true }).check(),
    choice: (name: string) => row.getByRole('radio', { name, exact: true }),
    note: row.getByRole('textbox'),
  }
}

export async function textOf(download: Download): Promise<string> {
  return readFile(await download.path(), 'utf8')
}

export async function saveFrom(page: Page, name: string | RegExp, scope = page.locator('body')): Promise<Download> {
  const [download] = await Promise.all([page.waitForEvent('download'), scope.getByRole('button', { name }).click()])
  return download
}
