import { expect, lab, saveFrom, test, textOf } from './helpers.ts'

test('all 14 rules show first, and filters only change what is visible', async ({ page }) => {
  await page.goto('')
  const rows = page.locator('[id^="rule-"]:not([id$="-details"])')
  const count = page.getByTestId('rule-count')
  await expect(rows.filter({ visible: true })).toHaveCount(14)
  await expect(count).toHaveText('Showing 14 of 14')

  for (const [name, shown] of [
    [/^Prompt/, 9],
    [/^Reviewer/, 5],
    [/^Penalties/, 2],
    [/^All/, 14],
  ] as const) {
    await page.locator('#compare').getByRole('radio', { name }).check()
    await expect(rows.filter({ visible: true })).toHaveCount(shown)
    await expect(count).toHaveText(`Showing ${shown} of 14`)
    await expect(lab(page).net).toHaveText('485')
  }
})

test('views switch columns, and the draft has no penalties to show', async ({ page }) => {
  await page.goto('')
  const compare = page.locator('#compare')
  const row = page.locator('#rule-09')
  const draft = row.getByText('All weekday workouts occur entirely outside 9:00 AM to 5:00 PM.')
  const revised = row.getByText('Every weekday workout')
  await expect(draft).toBeVisible()
  await expect(revised).toBeVisible()
  await compare.getByRole('radio', { name: 'Revised', exact: true }).check()
  await expect(draft).toBeHidden()
  await compare.getByRole('radio', { name: 'Original', exact: true }).check()
  await expect(draft).toBeVisible()
  await expect(revised).toBeHidden()
  await expect(page.getByTestId('rule-count')).toHaveText('Showing 12 of 14')

  await compare.getByRole('radio', { name: /^Penalties/ }).check()
  await expect(compare.getByText('The AI draft had no penalties. Both were added in the revision.')).toBeVisible()
  await compare.getByRole('button', { name: 'Show them side by side' }).click()
  await expect(page.locator('#rule-13')).toBeVisible()
})

test('the reason in the lab links to its rule, past any filter', async ({ page }) => {
  await page.goto('')
  await page.locator('#compare').getByRole('radio', { name: /^Penalties/ }).check()
  await expect(page.locator('#rule-09')).toBeHidden()
  await page.getByRole('link', { name: 'See rule 09 in the comparison' }).click()
  await expect(page.locator('#rule-09')).toBeInViewport()
  await expect(page.getByRole('button', { name: 'Details for rule 09' })).toBeFocused()
  await expect(page.locator('#rule-09-details')).toContainText('“I work Monday to Friday from 9:00 AM to 5:00 PM, so sessions have to fit outside those hours.”')
  expect(new URL(page.url()).hash).toBe('#rule-09')
})

test('a deep link opens its rule', async ({ page }) => {
  await page.goto('#rule-13')
  await expect(page.locator('#rule-13-details')).toBeVisible()
  await expect(page.locator('#rule-13')).toBeInViewport()
  await expect(page.locator('#rule-13-details')).toContainText('The runner only ruled out work hours. The 11 PM to 5 AM window is a limit I added.')
})

test('the full request is one click away and its phrases lead to rules', async ({ page }) => {
  await page.goto('')
  await page.getByText('Read the full request').click()
  await expect(page.locator('#compare blockquote, #compare details').first()).toContainText('I want to train for a 5K.')
  await page.locator('#compare details').getByRole('link', { name: /Rule 12/ }).click()
  await expect(page.locator('#rule-12-details')).toBeVisible()
})

test('details open and close with the keyboard', async ({ page }) => {
  await page.goto('')
  const button = page.getByRole('button', { name: 'Details for rule 03' })
  await button.focus()
  await page.keyboard.press('Enter')
  await expect(button).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator('#rule-03-details')).toContainText('The 20-minute cap is a judgment used for this exercise, not training advice.')
  await page.keyboard.press('Space')
  await expect(page.locator('#rule-03-details')).toBeHidden()

  await page.getByRole('button', { name: 'Open all details' }).click()
  await expect(page.locator('[id$="-details"]').filter({ visible: true })).toHaveCount(14)
  await page.getByRole('button', { name: 'Close all details' }).click()
  await expect(page.locator('[id$="-details"]').filter({ visible: true })).toHaveCount(0)
})

test('the CSV holds every rule and its weight', async ({ page }) => {
  await page.goto('')
  const file = await saveFrom(page, 'Rubric CSV', page.locator('#compare'))
  expect(file.suggestedFilename()).toBe('5k-rubric.csv')
  const lines = (await textOf(file)).trim().split('\r\n')
  expect(lines).toHaveLength(15)
  const points = lines.slice(1).map((line) => Number(/,(-?\d+),(?:Added penalty|Revised criterion),/.exec(line)?.[1]))
  expect(points).toEqual([80, 90, 80, 20, 20, 40, 30, 40, 60, 60, 15, 10, -40, -80])
})

test('printing gives the whole comparison on one page, whatever is on screen', async ({ page }) => {
  await page.goto('')
  await page.locator('#compare').getByRole('radio', { name: 'Original', exact: true }).check()
  await page.emulateMedia({ media: 'print' })
  const rows = page.locator('[id^="rule-"]:not([id$="-details"])')
  await expect(rows.filter({ visible: true })).toHaveCount(14)
  await expect(page.locator('#rule-14').getByText('5 km or more')).toBeVisible()
  await expect(page.locator('#lab')).toBeHidden()
  await expect(page.locator('#review')).toBeHidden()
  for (const format of ['Letter', 'A4'] as const) {
    const pdf = await page.pdf({ format, landscape: true, printBackground: true })
    expect(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)).toHaveLength(1)
  }
})

test('the one-page sheet shows every rule and serves a 2400 by 1600 image', async ({ page, request }) => {
  await page.goto('?view=sheet')
  const sheet = page.locator('#sheet')
  await expect(sheet.getByRole('row')).toHaveCount(15)
  await expect(sheet).toContainText('545 points')
  const [frame, last] = [await sheet.boundingBox(), await sheet.getByRole('row', { name: /^14/ }).boundingBox()]
  if (!frame || !last) throw new Error('The sheet did not render.')
  expect(last.y + last.height).toBeLessThan(frame.y + frame.height)
  expect(frame.width / frame.height).toBeCloseTo(1.5, 2)

  const link = await page.getByRole('link', { name: /Download PNG/ }).getAttribute('href')
  const png = await (await request.get(link ?? '')).body()
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([2400, 1600])

  await page.getByRole('link', { name: 'Back to the lab' }).click()
  await expect(page.locator('#compare')).toBeInViewport()
})
