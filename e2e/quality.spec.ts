import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { LOCALE_NAMES, LOCALES } from '../src/i18n/locale.ts'
import { expect, lab, MONDAY, openEverything, reviewRow, SATURDAY, test } from './helpers.ts'

async function expectAccessible(page: Page) {
  // Let the last change finish fading, so colors are measured as people see them.
  await page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== 'running'))
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => String(node.target)).join(' | ')}`)).toEqual([])
}

const sidewaysScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

/** Longer words and other scripts move everything around, so every language gets the same checks. */
for (const language of LOCALES)
  test.describe(LOCALE_NAMES[language], () => {
    test.use({ language })

    test('nothing scrolls sideways, and controls are big enough to touch', async ({ page, home, text }) => {
      await page.goto(home)
      await openEverything(page, text)
      expect(await sidewaysScroll(page)).toBe(0)

      const small = await page.evaluate(() =>
        [...document.querySelectorAll('button, select, textarea, summary, nav a, [role=slider], label:has(input), input:not(label input)')]
          .map((element) => ({ box: element.getBoundingClientRect(), name: element.getAttribute('aria-label') ?? element.textContent }))
          .filter(({ box }) => box.width > 0 && (box.height < 43.5 || box.width < 24))
          .map(({ box, name }) => `${name} ${Math.round(box.width)}x${Math.round(box.height)}`),
      )
      expect(small).toEqual([])
    })

    test('timeline labels stay whole and apart for any run', async ({ page, home, hasTouch }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto(home)
      await page.evaluate(() => document.fonts.ready)
      await page.locator('#bench').scrollIntoViewIfNeeded()
      const check = async () => {
        const [start, length] = [document.querySelector('input[type=time]'), document.querySelector('input[type=number]')]
        const plot = document.querySelector('#bench [role=slider]')?.parentElement
        const days = plot?.previousElementSibling
        if (!start || !length || !plot || !days) return ['The timeline is missing.']
        const type = (input: Element, value: string) => {
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, value)
          input.dispatchEvent(new Event('input', { bubbles: true }))
        }
        // Some labels hide themselves when they do not fit. Those cannot be hit with a pointer either.
        const isShown = (element: Element) => {
          const { left, top, width, height } = element.getBoundingClientRect()
          return element.contains(document.elementFromPoint(left + width / 2, top + height / 2))
        }
        plot.scrollIntoView({ block: 'center', behavior: 'instant' })
        const found: string[] = []
        for (const minutes of [1, 30, 90, 180, 360, 720, 1440])
          for (let from = 0; from < 1440; from += 85) {
            const time = `${String(Math.floor(from / 60)).padStart(2, '0')}:${String(from % 60).padStart(2, '0')}`
            type(start, time)
            type(length, String(minutes))
            await new Promise((resolve) => setTimeout(resolve))
            const times = [...plot.querySelectorAll('[class*=_tick_] > span')].filter(isShown)
            if (!times.length) found.push(`no times on the axis (${time} for ${minutes})`)
            const labels = [...times, ...plot.querySelectorAll('[class*=_time_], [class*=_bracket_] p'), ...days.children]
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
      }
      // The timeline is narrowest on a small laptop, where it shares the row with the rules and the score.
      for (const width of hasTouch ? [page.viewportSize()?.width ?? 0] : [1200, 1440]) {
        await page.setViewportSize({ width, height: 900 })
        expect(await page.evaluate(check), `at ${width} pixels`).toEqual([])
      }
    })

    test('nothing is squeezed or spills over its neighbor at any width', async ({ page, home, text, hasTouch }) => {
      test.skip(hasTouch, 'One browser is enough to resize')
      await page.goto(home)
      await openEverything(page, text)
      for (const width of [320, 360, 640, 768, 1024, 1150, 1280, 1920]) {
        await page.setViewportSize({ width, height: 800 })
        const problems = await page.evaluate(() => {
          const spills = [...document.querySelectorAll('[role=group]:not(#bench), fieldset, label, button, nav, table, dl')]
            .filter((element) => element.clientWidth > 2 && element.scrollWidth - element.clientWidth > 1)
            .map((element) => `spills: ${element.textContent.slice(0, 40)}`)
          const squeezed = [...document.querySelectorAll('#review li p + p, #compare td p, #cases h4')]
            .filter((element) => element.clientWidth > 2 && element.clientWidth < 150 && element.clientHeight > 110)
            .map((element) => `squeezed: ${element.textContent.slice(0, 40)}`)
          // The opening hides whatever crosses its edge, so nothing there would ever scroll.
          const edge = document.documentElement.clientWidth + 0.5
          const cut = [...document.querySelectorAll('main :is(h1, h2, h3, h4, p, table, ol, ul, dl, details, button)')]
            .filter((element) => element.clientWidth > 2 && !element.closest('[aria-hidden=true]'))
            .filter((element) => element.getBoundingClientRect().left < 0 || element.getBoundingClientRect().right > edge)
            .map((element) => `cut off: ${element.textContent.slice(0, 40)}`)
          return [...spills, ...squeezed, ...cut]
        })
        expect(problems, `at ${width} pixels`).toEqual([])
        expect(await sidewaysScroll(page), `at ${width} pixels`).toBe(0)

        const hours = await page.locator('#week [class*=_axis_] > span:visible').evaluateAll((labels) =>
          labels.map((label) => ({ text: label.textContent, left: label.getBoundingClientRect().left, right: label.getBoundingClientRect().right })),
        )
        expect(hours.length, `hours under the week at ${width} pixels`).toBeGreaterThanOrEqual(5)
        const touching = hours.filter(({ left }, i) => left < (hours[i - 1]?.right ?? 0) + 4)
        expect(touching, `hours under the week at ${width} pixels`).toEqual([])
      }
    })

    test('the page passes an accessibility scan in its main states', async ({ page, home, text }) => {
      await page.goto(home)
      await expectAccessible(page)

      await page.locator('#bench').getByRole('button', { name: text.presets.both }).click()
      await reviewRow(page, '03', text).choose('missed')
      await reviewRow(page, '13', text).choose('clear')
      await openEverything(page, text)
      await expectAccessible(page)
    })

    test('dialogs, menus, errors and the sheet pass an accessibility scan', async ({ page, home, text }) => {
      await page.goto(home)
      await page.getByRole('button', { name: new RegExp(`^${text.header.language}`) }).click()
      await expect(page.locator('[popover]')).toBeVisible()
      await expectAccessible(page)
      await page.keyboard.press('Escape')

      await page.getByRole('button', { name: text.lab.slide }).click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await expectAccessible(page)
      await page.keyboard.press('Escape')
      await lab(page, text).length.fill('')
      await expectAccessible(page)

      await page.goto(`${home}?view=sheet`)
      await expect(page.locator('#sheet')).toBeVisible()
      await expectAccessible(page)
    })

    test.describe('without scripts', () => {
      test.use({ javaScriptEnabled: false })
      test('the example and the comparison can still be read', async ({ page, home, text, request }) => {
        await page.goto(home)
        await expect(lab(page, text).net).toHaveText('485')
        await expect(page.locator('[id^="rule-"]:not([id$="-details"])').filter({ visible: true })).toHaveCount(14)
        await expect(page.getByText(text.learned.lesson)).toBeVisible()
        // Rows under "Look closer" are native, so they open here as well.
        await page.locator('#words > summary').click()
        await expect(page.getByText(text.words[0]?.[1] ?? '')).toBeVisible()
        // Chromium does not render <noscript> when a test turns scripts off, so check the source instead.
        expect(await (await request.get(home)).text()).toContain(text.meta.noScript)
      })
    })
  })

test('the review score stays in view on a short laptop window', async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'Laptops only')
  await page.setViewportSize({ width: 1366, height: 625 })
  await page.goto('')
  await page.locator('#review-10').scrollIntoViewIfNeeded()
  await expect(page.getByTestId('review-net')).toBeInViewport()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeInViewport()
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
  await expect(lab(page).day(MONDAY)).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(lab(page).net).toHaveText('545')
})

test('the header shows which step is being read', async ({ page }) => {
  await page.goto('')
  const steps = page.getByRole('navigation', { name: 'The five steps' })
  const current = steps.locator('[aria-current=step]')
  await expect(steps.getByRole('link')).toHaveCount(5)
  await expect(current).toHaveAttribute('href', '#lab')
  for (const step of ['compare', 'review', 'agreement', 'learned']) {
    await steps.locator(`[href="#${step}"]`).click()
    await expect(page.locator(`#${step} h2`).first()).toBeInViewport()
    await expect(current).toHaveAttribute('href', `#${step}`)
  }
})

test('reduced motion changes scores without animation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('')
  await lab(page).day(SATURDAY).check()
  expect(await lab(page).net.textContent()).toBe('545')
  const moving = await page.evaluate(() => document.getAnimations().filter((animation) => Number(animation.effect?.getTiming().duration) > 1).length)
  expect(moving).toBe(0)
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
