import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, lab, reviewRow, test } from './helpers.ts'

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => String(node.target)).join(' | ')}`)).toEqual([])
}

const sidewaysScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test('nothing scrolls sideways, and controls are big enough to touch', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Open all details' }).click()
  await page.getByText('Read the full request').click()
  await page.getByRole('radio', { name: 'Simulated example' }).check()
  expect(await sidewaysScroll(page)).toBe(0)

  const small = await page.evaluate(() =>
    [...document.querySelectorAll('button, select, textarea, summary, nav a, [role=slider], label:has(input), input:not(label input)')]
      .map((element) => ({ box: element.getBoundingClientRect(), name: element.getAttribute('aria-label') ?? element.textContent }))
      .filter(({ box }) => box.width > 0 && (box.height < 43.5 || box.width < 24))
      .map(({ box, name }) => `${name} ${Math.round(box.width)}x${Math.round(box.height)}`),
  )
  expect(small).toEqual([])
})

test('timeline labels stay whole and apart for any run', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('')
  await page.evaluate(() => document.fonts.ready)
  const problems = await page.evaluate(async () => {
    const [start, length] = [document.querySelector('input[type=time]'), document.querySelector('input[type=number]')]
    const plot = document.querySelector('#bench [role=slider]')?.parentElement
    const days = plot?.previousElementSibling
    if (!start || !length || !plot || !days) return ['The timeline is missing.']
    const type = (input: Element, value: string) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, value)
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }
    const found: string[] = []
    for (const minutes of [1, 30, 90, 180, 360, 720, 1440])
      for (let from = 0; from < 1440; from += 85) {
        const time = `${String(Math.floor(from / 60)).padStart(2, '0')}:${String(from % 60).padStart(2, '0')}`
        type(start, time)
        type(length, String(minutes))
        await new Promise((resolve) => setTimeout(resolve))
        // The names of zones hide themselves when they do not fit, so only the other labels can collide.
        const labels = [...plot.querySelectorAll('[class*=_time_], [class*=_bracket_] p, [class*=_tick_] > span'), ...days.children]
          .map((element) => {
            const range = document.createRange()
            range.selectNodeContents(element)
            return { text: `${element.textContent} (${time} for ${minutes})`, box: range.getBoundingClientRect() }
          })
          .filter(({ box }) => box.width > 1)
        const edge = plot.getBoundingClientRect()
        labels.forEach(({ text, box }, i) => {
          if (box.left < edge.left - 1 || box.right > edge.right + 1) found.push(`cut: ${text}`)
          for (const other of labels.slice(i + 1))
            if (
              Math.min(box.right, other.box.right) > Math.max(box.left, other.box.left) &&
              Math.min(box.bottom, other.box.bottom) > Math.max(box.top, other.box.top) + 3
            )
              found.push(`touching: ${text} and ${other.text}`)
        })
      }
    return found
  })
  expect(problems).toEqual([])
})

test.describe('window sizes between the usual ones', () => {
  test.skip(({ isMobile, hasTouch }) => isMobile || hasTouch, 'One browser is enough to resize')

  test('nothing is squeezed or spills over its neighbor', async ({ page }) => {
    await page.goto('')
    await page.getByRole('radio', { name: 'Simulated example' }).check()
    for (const width of [320, 360, 640, 768, 1024, 1150, 1280, 1920]) {
      await page.setViewportSize({ width, height: 800 })
      const problems = await page.evaluate(() => {
        const spills = [...document.querySelectorAll('[role=group]:not(#bench), fieldset, label, button, nav, table, dl')]
          .filter((element) => element.clientWidth > 2 && element.scrollWidth - element.clientWidth > 1)
          .map((element) => `spills: ${element.textContent.slice(0, 40)}`)
        const squeezed = [...document.querySelectorAll('#review li p + p, #compare td p, #cases h3')]
          .filter((element) => element.clientWidth > 2 && element.clientWidth < 150 && element.clientHeight > 110)
          .map((element) => `squeezed: ${element.textContent.slice(0, 40)}`)
        return [...spills, ...squeezed]
      })
      expect(problems, `at ${width} pixels`).toEqual([])
      expect(await sidewaysScroll(page), `at ${width} pixels`).toBe(0)
    }
  })

  test('the review score stays in view on a short laptop window', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 625 })
    await page.goto('')
    await page.locator('#review-10').scrollIntoViewIfNeeded()
    await expect(page.getByTestId('review-net')).toBeInViewport()
    await expect(page.getByRole('button', { name: 'Undo' })).toBeInViewport()
  })
})

test('the page passes an accessibility scan in its main states', async ({ page }) => {
  await page.goto('')
  await expectAccessible(page)

  await page.locator('#bench').getByRole('button', { name: 'Both penalties' }).click()
  await page.getByRole('button', { name: 'Open all details' }).click()
  await page.getByText('Read the full request').click()
  await reviewRow(page, '03').choose('Missed')
  await reviewRow(page, '13').choose('Clear')
  await page.getByRole('radio', { name: 'Simulated example' }).check()
  await expectAccessible(page)
})

test('dialogs, errors and the sheet pass an accessibility scan', async ({ page }) => {
  await page.goto('')
  await page.getByRole('button', { name: 'Export slide' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expectAccessible(page)
  await page.keyboard.press('Escape')
  await lab(page).length.fill('')
  await expectAccessible(page)
  await page.goto('?view=sheet')
  await expect(page.locator('#sheet')).toBeVisible()
  await expectAccessible(page)
})

test('a keyboard reaches the content first', async ({ page }) => {
  await page.goto('')
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: 'Skip to the content' })
  await expect(skip).toBeFocused()
  await expect(skip).toBeInViewport()
  await page.keyboard.press('Enter')
  await expect(page.locator('main')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(lab(page).day('Monday')).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(lab(page).net).toHaveText('545')
})

test('reduced motion changes scores without animation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('')
  await lab(page).day('Saturday').check()
  expect(await lab(page).net.textContent()).toBe('545')
})

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false })
  test('the example and the comparison can still be read', async ({ page, request }) => {
    await page.goto('')
    await expect(lab(page).net).toHaveText('485')
    await expect(page.locator('[id^="rule-"]:not([id$="-details"])').filter({ visible: true })).toHaveCount(14)
    await expect(page.getByText('A start time can look right even when the workout runs into work.')).toBeVisible()
    // Chromium does not render <noscript> when a test turns scripts off, so check the source instead.
    expect(await (await request.get('')).text()).toContain('Changing the run and recording a review need JavaScript.')
  })
})

test('a shared link never flashes the starting score', async ({ page }) => {
  // Hold the app back, as a slow connection would.
  await page.route('**/assets/index-*.js', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 700))
    await route.continue()
  })
  await page.goto('?day=5&start=0845&min=30&early5k=0', { waitUntil: 'commit' })
  await expect(page.getByTestId('net')).toHaveText('485')
  await expect(page.getByTestId('net')).toBeHidden()
  await expect(page.getByTestId('net')).toHaveText('545')
  await expect(page.getByTestId('net')).toBeVisible()
})
