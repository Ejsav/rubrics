import { readFile } from 'node:fs/promises'
import type { Locator } from '@playwright/test'
import { expect, lab, MONDAY, openCloser, SATURDAY, sizeOfPng, test } from './helpers.ts'

/** The bar's place on screen once it has stopped moving. */
async function settledBox(bar: Locator) {
  await bar.scrollIntoViewIfNeeded()
  await bar.evaluate((element) => Promise.all(element.getAnimations().map((animation) => animation.finished)))
  const box = await bar.boundingBox()
  if (!box) throw new Error('The run has no bar.')
  return box
}

test('the first screen answers the question', async ({ page }, info) => {
  await page.goto('')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What changes when a run starts at 8:45 AM?')
  await expect(lab(page).net).toHaveText('485')
  await expect(lab(page).day(MONDAY)).toBeChecked()
  await expect(page.getByText('The run bumps into work time.')).toBeVisible()
  await expect(page.getByText('15 minutes of this run fall inside Monday’s work hours.')).toBeVisible()
  await expect(lab(page).bench.getByText('Illustrative scenario')).toBeVisible()

  if (info.project.name !== 'desktop') return
  for (const item of [page.getByRole('heading', { level: 1 }), lab(page).day(MONDAY), lab(page).net, lab(page).start])
    await expect(item).toBeInViewport()
})

test('the same run scores 485 on Monday and 545 on Saturday', async ({ page }) => {
  await page.goto('')
  const { net, day, bench } = lab(page)
  await day(SATURDAY).check()
  await expect(net).toHaveText('545')
  await expect(bench.getByText('Saturday has no work hours to run into.')).toBeVisible()
  await day(MONDAY).check()
  await expect(net).toHaveText('485')
})

test('one more minute past 9 AM costs the work-hours points', async ({ page }) => {
  await page.goto('')
  const { net, start, length, anyDay, bench } = lab(page)
  await start.fill('08:30')
  await expect(net).toHaveText('545')
  await expect(bench.getByText('The run ends at 9 AM, right as work starts. That still fits.')).toBeVisible()

  await page.getByRole('button', { name: 'One minute longer' }).click()
  await expect(length).toHaveValue('31')
  await expect(net).toHaveText('485')
  await expect(bench.getByText('1 minute of this run falls inside Monday’s work hours.')).toBeVisible()

  await anyDay.selectOption('Sunday')
  await expect(net).toHaveText('545')
})

test('each penalty applies once, however often it could', async ({ page }) => {
  await page.goto('')
  const { net, start, length, early } = lab(page)
  // Two nights and two workdays are touched, and each rule still counts once: 545 − 60 − 40 − 80.
  await start.fill('16:00')
  await length.fill('1440')
  await early.check()
  await expect(net).toHaveText('365')
  await early.uncheck()
  await expect(net).toHaveText('445')
})

test('presets cover overnight, both penalties and midnight', async ({ page }) => {
  await page.goto('')
  const { net, bench } = lab(page)
  await bench.getByRole('button', { name: 'Late Wednesday' }).click()
  await expect(net).toHaveText('505')
  await bench.getByRole('button', { name: 'Both penalties' }).click()
  await expect(net).toHaveText('425')

  await bench.getByRole('link', { name: 'All 11 tricky runs' }).click()
  await expect(page.locator('#cases').getByRole('listitem').filter({ has: page.getByRole('heading') })).toHaveCount(11)
  await page.getByRole('button', { name: 'Load Sunday into Monday' }).click()
  await expect(bench).toBeFocused()
  await expect(bench).toBeInViewport()
  await expect(net).toHaveText('505')
})

test('invalid input removes the score instead of leaving an old one', async ({ page }) => {
  await page.goto('')
  const { net, length, start, bench } = lab(page)
  // The race beside the title draws a light for each rule. Without a score there is nothing to race for.
  const lights = page.locator('#lab header svg g')
  await expect(lights).not.toHaveCount(0)
  for (const bad of ['', '0', '1441', '12.5']) {
    await length.fill(bad)
    await expect(bench.getByText('No score', { exact: true })).toBeVisible()
    await expect(net).toHaveCount(0)
    await expect(lights).toHaveCount(0)
    await expect(length).toHaveAccessibleDescription('Enter whole minutes from 1 to 1,440.')
    await expect(page.getByRole('button', { name: 'Copy link' })).toBeDisabled()
    await expect(page.getByRole('button', { name: 'Export slide' })).toBeDisabled()
  }
  await length.fill('30')
  await expect(net).toHaveText('485')

  await start.fill('')
  await expect(net).toHaveCount(0)
  await expect(start).toHaveAccessibleDescription('Enter a start time, such as 8:45 AM.')
  await page.getByRole('button', { name: 'Restore example' }).click()
  await expect(net).toHaveText('485')
  await expect(page.getByRole('button', { name: 'Restore example' })).toBeDisabled()
})

test('the timeline works with a pointer and with the keyboard', async ({ page }) => {
  await page.goto('')
  const { net, start, length } = lab(page)
  const bar = page.getByRole('slider', { name: 'Start time' })
  const end = page.getByRole('slider', { name: 'Length' })

  await bar.focus()
  await page.keyboard.press('Shift+ArrowLeft')
  await expect(start).toHaveValue('08:30')
  await expect(net).toHaveText('545')
  await expect(bar).toHaveAttribute('aria-valuetext', /^8:30\sAM, Monday$/)
  await end.focus()
  await page.keyboard.press('ArrowRight')
  await expect(length).toHaveValue('31')
  await expect(net).toHaveText('485')

  await page.getByRole('button', { name: 'Restore example' }).click()
  await expect(start).toHaveValue('08:45')
  const box = await settledBox(bar)
  // Half the bar is 15 minutes.
  await page.mouse.move(box.x + box.width * 0.75, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.25, box.y + box.height / 2, { steps: 5 })
  await page.mouse.up()
  await expect(start).toHaveValue('08:30')
  await expect(net).toHaveText('545')
})

test('a finger can drag the run without scrolling the page', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'Needs a touch screen')
  await page.goto('')
  const { net, start } = lab(page)
  const box = await settledBox(page.getByRole('slider', { name: 'Start time' }))
  const scrolled = await page.evaluate(() => window.scrollY)
  const y = box.y + box.height / 2
  const at = (part: number) => [{ x: box.x + box.width * part, y }]
  // Playwright has no touch drag, so speak to the browser directly.
  const browser = await page.context().newCDPSession(page)
  await browser.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0.75) })
  for (const part of [0.65, 0.55, 0.45, 0.35, 0.25])
    await browser.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(part) })
  await browser.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await expect(start).toHaveValue('08:30')
  await expect(net).toHaveText('545')
  expect(await page.evaluate(() => window.scrollY)).toBe(scrolled)
})

test('the suggested fix and the week view both move the run', async ({ page }) => {
  await page.goto('')
  const { net, start, anyDay } = lab(page)
  await page.getByRole('button', { name: 'Move it there' }).click()
  await expect(start).toHaveValue('08:30')
  await expect(net).toHaveText('545')

  await openCloser(page, 'week')
  await expect(page.locator('#week')).toContainText('4,812 of 10,080 start minutes fit')
  const lanes = page.getByTestId('week-lanes')
  await lanes.scrollIntoViewIfNeeded()
  const box = await lanes.boundingBox()
  if (!box) throw new Error('The week has no lanes.')
  // Wednesday is the third lane, and noon is halfway along it.
  await lanes.click({ position: { x: box.width / 2, y: (box.height * 2.5) / 7 } })
  await expect(anyDay).toHaveValue('2')
  await expect(start).toHaveValue('12:00')
  await expect(net).toHaveText('485')
})

test('the points add up rule by rule', async ({ page }) => {
  await page.goto('')
  await openCloser(page, 'points')
  const points = await page.locator('#points tbody tr td:last-child').allTextContents()
  expect(points).toHaveLength(14)
  const sum = points.reduce((total, cell) => total + Number.parseInt(cell.replace('−', '-')), 0)
  expect(sum).toBe(485)
  await expect(page.locator('#points tfoot')).toContainText('485 of 545')
})

test('every rule has a light, and the light leads to the rule', async ({ page }) => {
  await page.goto('')
  const { bench, day } = lab(page)
  await expect(bench.getByRole('link', { name: /^\d\d .+: (Met|Clear), / })).toHaveCount(13)
  await expect(bench.getByText('13 of 14 are OK')).toBeVisible()
  await bench.getByRole('link', { name: '09 Work hours: Missed, 0 of 60' }).click()
  await expect(page.getByRole('button', { name: 'Details for rule 09' })).toBeFocused()
  await day(SATURDAY).check()
  await expect(bench.getByText('14 of 14 are OK')).toBeVisible()
  await expect(bench.getByText('The run fits. It loses no points.')).toBeVisible()
})

test('a copied link holds the four settings and opens the same run', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('')
  const { net, anyDay, start, length, early } = lab(page)
  await anyDay.selectOption('Wednesday')
  await start.fill('22:45')
  await early.check()
  await page.getByRole('button', { name: 'Copy link' }).click()
  await expect(page.getByRole('button', { name: 'Link copied' })).toBeVisible()

  const link = await page.evaluate(() => navigator.clipboard.readText())
  expect(Object.fromEntries(new URL(link).searchParams)).toEqual({ day: '2', start: '2245', min: '30', early5k: '1' })
  expect(new URL(link).hash).toBe('')

  await page.goto(link)
  await expect(net).toHaveText('425')
  await expect(anyDay).toHaveValue('2')
  await expect(start).toHaveValue('22:45')
  await expect(length).toHaveValue('30')
  await expect(early).toBeChecked()
})

test('a broken link falls back to the starting example and says so', async ({ page }) => {
  await page.goto('?day=9&start=0845&min=30&early5k=0')
  await expect(page.getByRole('alert')).toContainText('That link had settings this page could not read')
  await expect(lab(page).net).toHaveText('485')
  await lab(page).day(SATURDAY).check()
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('slides export at the size they promise', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Export slide' }).click()
  const dialog = page.getByRole('dialog', { name: 'Export this result as a slide' })
  await expect(dialog.getByRole('img', { name: /Score 485 of 545/ })).toBeVisible()
  for (const [name, width, height] of [
    ['Slide, 16:9', 3840, 2160],
    ['Page, 3:2', 2400, 1600],
    ['Link card', 2400, 1260],
  ] as const) {
    await dialog.getByRole('radio', { name }).check()
    const [file] = await Promise.all([page.waitForEvent('download'), dialog.getByRole('button', { name: 'Download PNG' }).click()])
    expect(file.suggestedFilename()).toBe(`5k-rubric-monday-0845-30min-${width}x${height}.png`)
    expect(sizeOfPng(await readFile(await file.path()))).toEqual([width, height])
  }
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Export slide' })).toBeFocused()
})
