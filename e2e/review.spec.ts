import { expect, reviewRow, saveFrom, test, textOf } from './helpers.ts'

test('a review starts empty and stays provisional until every rule is decided', async ({ page }) => {
  await page.goto('')
  const summary = page.locator('#summary')
  await expect(page.locator('#review').getByRole('radio', { name: 'Unreviewed', exact: true, checked: true })).toHaveCount(14)
  await expect(page.getByTestId('review-state')).toHaveText('Provisional')
  await expect(summary).toContainText('−120 to 545')

  for (let i = 1; i <= 14; i++) {
    await reviewRow(page, String(i).padStart(2, '0')).choose(i > 12 ? 'clear' : 'met')
    if (i < 14) await expect(page.getByTestId('review-state')).toHaveText('Provisional')
  }
  await expect(page.getByTestId('review-state')).toHaveText('Complete')
  await expect(page.getByTestId('review-net')).toHaveText('545')

  await reviewRow(page, '14').choose('triggered')
  await expect(page.getByTestId('review-net')).toHaveText('465')
  await expect(summary).toContainText('Deducted80')
})

test('undo, redo and history reach any earlier point', async ({ page }) => {
  await page.goto('')
  const net = page.getByTestId('review-net')
  await reviewRow(page, '01').choose('met')
  await reviewRow(page, '02').choose('met')
  await reviewRow(page, '02').note.fill('Sunday of week 4 is a race.')
  await expect(net).toHaveText('170')

  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(reviewRow(page, '02').note).toHaveValue('')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(net).toHaveText('80')
  await page.getByRole('button', { name: 'Redo' }).click()
  await expect(net).toHaveText('170')

  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(net).toHaveText('0')
  await page.getByRole('button', { name: /02 5K goal: evidence/ }).click()
  await expect(net).toHaveText('170')
  await expect(reviewRow(page, '02').note).toHaveValue('Sunday of week 4 is a race.')
})

test('two reviews stay separate and meet only on shared rules', async ({ page }) => {
  await page.goto('')
  const agreement = page.locator('#agreement')
  await reviewRow(page, '01').choose('met')
  await reviewRow(page, '13').choose('triggered')
  await reviewRow(page, '13').note.fill('Thursday starts at 10:45 PM.')
  await expect(agreement.getByText('No shared decisions yet')).toBeVisible()

  await page.getByRole('radio', { name: /^Review B/ }).check()
  await expect(reviewRow(page, '01').choice('unreviewed')).toBeChecked()
  await expect(reviewRow(page, '13').note).toHaveValue('')
  await reviewRow(page, '02').choose('met')
  await expect(agreement.getByText('No shared decisions yet')).toBeVisible()
  await reviewRow(page, '01').choose('met')
  await reviewRow(page, '13').choose('clear')

  await expect(page.getByTestId('agreement')).toHaveText('1 of 2')
  const dispute = agreement.getByRole('list', { name: 'Disagreements' }).getByRole('listitem')
  await expect(dispute).toHaveCount(1)
  await expect(dispute).toContainText('Thursday starts at 10:45 PM.')
  await expect(dispute).toContainText('No evidence noted')
  await expect(dispute).toContainText('+40')
})

test('notes are plain text and never leave the page', async ({ page }) => {
  await page.goto('')
  const secret = '<img src=x onerror="document.title=\'broken\'"> zebra-note'
  await reviewRow(page, '03').choose('met')
  await reviewRow(page, '03').note.fill(secret)
  await page.getByRole('radio', { name: /^Review B/ }).check()
  await reviewRow(page, '03').choose('missed')
  await expect(page.locator('#agreement')).toContainText('zebra-note')
  await expect(page.locator('#agreement img')).toHaveCount(0)
  await expect(page).toHaveTitle(/^5K Rubric Lab/)

  await page.locator('#bench').getByRole('button', { name: 'Both penalties' }).click()
  await expect.poll(() => page.url()).toContain('start=')
  expect(decodeURIComponent(page.url())).not.toContain('zebra')
  const stored = await page.evaluate(() =>
    JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage), document.cookie, history.state]),
  )
  expect(stored).not.toContain('zebra')
})

test('a downloaded review can be reset and loaded back', async ({ page }) => {
  await page.goto('')
  const summary = page.locator('#summary')
  await reviewRow(page, '12').choose('missed')
  await reviewRow(page, '12').note.fill('The plan is a table, not a file.')
  const file = await saveFrom(page, 'Download JSON', summary)
  expect(file.suggestedFilename()).toBe('5k-review-a.json')
  const saved = JSON.parse(await textOf(file)) as { status: string; score: { reviewed: number } }
  expect(saved).toMatchObject({ status: 'provisional', score: { net: 0, reviewed: 1, total: 14 } })

  await summary.getByRole('button', { name: 'Reset' }).click()
  const dialog = page.getByRole('dialog', { name: 'Reset review A?' })
  await expect(dialog).toContainText('This clears 1 decision and 1 note.')
  await dialog.getByRole('button', { name: 'Keep it' }).click()
  await expect(reviewRow(page, '12').choice('missed')).toBeChecked()
  await summary.getByRole('button', { name: 'Reset' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Reset review A' }).click()
  await expect(reviewRow(page, '12').choice('unreviewed')).toBeChecked()

  await summary.locator('input[type="file"]').setInputFiles(await file.path())
  await expect(reviewRow(page, '12').choice('missed')).toBeChecked()
  await expect(reviewRow(page, '12').note).toHaveValue('The plan is a table, not a file.')

  await summary.locator('input[type="file"]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') })
  await expect(summary.getByRole('alert')).toContainText('Review A was not changed.')
  await expect(reviewRow(page, '12').choice('missed')).toBeChecked()
})

test('reports say what is unfinished and what is simulated', async ({ page }) => {
  await page.goto('')
  await reviewRow(page, '01').choose('met')
  const report = await textOf(await saveFrom(page, 'Report', page.locator('#summary')))
  expect(report).toContain('Provisional')

  await page.getByRole('radio', { name: 'Simulated example' }).check()
  await expect(page.getByTestId('agreement')).toHaveText('10 of 13')
  await expect(page.locator('#agreement')).toContainText('They are not real reviewers')
  const agreement = await textOf(await saveFrom(page, 'Download agreement report'))
  expect(agreement).toMatch(/simulated/i)

  await expect(reviewRow(page, '01').choice('met')).toBeChecked()
  await expect(reviewRow(page, '02').choice('unreviewed')).toBeChecked()
  await page.getByRole('radio', { name: 'Your reviews' }).check()
  await expect(page.locator('#agreement').getByText('No shared decisions yet')).toBeVisible()
})

test('a whole review can be done from the keyboard', async ({ page }) => {
  await page.goto('')
  await reviewRow(page, '01').choice('unreviewed').focus()
  await page.keyboard.press('1')
  await page.keyboard.press('j')
  await expect(reviewRow(page, '02').choice('unreviewed')).toBeFocused()
  await page.keyboard.press('2')
  await expect(reviewRow(page, '02').choice('missed')).toBeChecked()
  await page.keyboard.press('e')
  await expect(reviewRow(page, '02').note).toBeFocused()
  await page.keyboard.type('12 km race')
  await expect(reviewRow(page, '02').note).toHaveValue('12 km race')
  await page.keyboard.press('Escape')
  await page.keyboard.press('0')
  await expect(reviewRow(page, '02').choice('unreviewed')).toBeChecked()
  await page.keyboard.press('ControlOrMeta+z')
  await expect(reviewRow(page, '02').choice('missed')).toBeChecked()
  await expect(page.getByTestId('review-net')).toHaveText('80')
})

test('the shortcuts work on a Hindi keyboard', async ({ page }) => {
  await page.goto('hi/')
  const { hi } = await import('../src/i18n/hi.ts')
  const { row, choice, note } = reviewRow(page, '01', hi)
  // The same keys, but each one types a Devanagari character.
  const press = (key: string, code: string, ctrlKey = false) =>
    row.locator('input:checked').dispatchEvent('keydown', { key, code, ctrlKey })
  await press('१', 'Digit1')
  await expect(choice('met')).toBeChecked()
  await press('ॆ', 'KeyZ', true)
  await expect(choice('unreviewed')).toBeChecked()
  await press('ा', 'KeyE')
  await expect(note).toBeFocused()
})
