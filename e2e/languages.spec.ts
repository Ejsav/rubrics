import type { Page } from '@playwright/test'
import { LOCALE_NAMES, LOCALE_TAGS, LOCALES } from '../src/i18n/locale.ts'
import { expect, lab, MONDAY, openEverything, reviewRow, SATURDAY, saveFrom, sizeOfPng, test, textOf } from './helpers.ts'

const TRANSLATED = LOCALES.filter((language) => language !== 'en')

/** Everything the page says: visible text, names for screen readers, tooltips and the head of the document. */
const everythingSaid = (page: Page) =>
  page.evaluate(() => {
    const said = new Set<string>([document.title])
    const add = (words: string | null | undefined) => {
      const clean = words?.replace(/\s+/g, ' ').trim()
      if (clean) said.add(clean)
    }
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) if (!walker.currentNode.parentElement?.closest('script, style')) add(walker.currentNode.textContent)
    for (const element of document.querySelectorAll('body *'))
      for (const name of ['aria-label', 'aria-valuetext', 'aria-description', 'title', 'alt', 'placeholder'])
        add(element.getAttribute(name))
    for (const meta of document.querySelectorAll('meta[name=description], meta[property="og:title"], meta[property="og:description"], meta[property="og:image:alt"]'))
      add(meta.getAttribute('content'))
    return [...said]
  })

/** Names and file types are the same in every language, and Spanish spells a few whole labels as English does. */
const SHARED_WORDS =
  /5K Rubric Lab|Eric Jokl|JavaScript|Excel|JSON|CSV|PDF|PNG|xlsx?|Shift|kappa|English|Español|\bAI\b|\b\d+K\b|\bkm\b|\bmin\b|[ap]\. m\.|^(?:Hindi|Original|Plan|Provisional)$/g

for (const language of TRANSLATED)
  test.describe(LOCALE_NAMES[language], () => {
    test.use({ language })

    test('has a page of its own, with the same scores', async ({ page, home, text }) => {
      await page.goto(home)
      await expect(page.locator('html')).toHaveAttribute('lang', LOCALE_TAGS[language])
      await expect(page).toHaveTitle(text.meta.title)
      await expect(page.locator('meta[name=description]')).toHaveAttribute('content', text.meta.description)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(text.lab.question)

      const { net, day, bench } = lab(page, text)
      await expect(net).toHaveText('485')
      await expect(bench.getByText(text.reason({ kind: 'work-overlap', minutes: 15, days: [MONDAY] }))).toBeVisible()
      await day(SATURDAY).check()
      await expect(net).toHaveText('545')
      await expect(bench.getByText(text.reason({ kind: 'no-work-day', day: SATURDAY }))).toBeVisible()
      await bench.getByRole('button', { name: text.presets.both }).click()
      await expect(net).toHaveText('425')
    })

    test('leaves nothing in English', async ({ page, home, text }) => {
      const visit = async (address: string, words: typeof text) => {
        await page.goto(address)
        await openEverything(page, words)
        const first = await everythingSaid(page)
        await lab(page, words).length.fill('')
        await lab(page, words).start.fill('')
        const broken = await everythingSaid(page)
        await page.getByRole('button', { name: words.lab.restore }).click()
        await page.getByRole('button', { name: words.lab.slide }).click()
        await expect(page.getByRole('dialog')).toBeVisible()
        const dialog = await everythingSaid(page)
        await page.goto(`${address}?view=sheet`)
        await expect(page.locator('#sheet')).toBeVisible()
        return new Set([...first, ...broken, ...dialog, ...(await everythingSaid(page))])
      }
      const { en } = await import('../src/i18n/en.ts')
      const english = await visit('./', en)
      const here = await visit(home, text)
      const original = en.prompt.replace(/\s+/g, ' ').trim()
      const left = [...here].filter(
        (words) => words !== original && english.has(words) && /\p{Script=Latin}{2}/u.test(words.replace(SHARED_WORDS, '')),
      )
      expect(left).toEqual([])
    })

    test('opens a shared run', async ({ page, home, text }) => {
      await page.goto(`${home}?day=6&start=2345&min=30&early5k=0`)
      const { net, anyDay, start } = lab(page, text)
      await expect(net).toHaveText('505')
      await expect(anyDay).toHaveValue('6')
      await expect(start).toHaveValue('23:45')
      await page.goto(`${home}?day=9`)
      await expect(page.getByRole('alert')).toHaveText(text.lab.badLink)
    })

    test('writes its downloads in the same language', async ({ page, home, text }) => {
      await page.goto(home)
      const csv = await saveFrom(page, text.compare.csv, page.locator('#compare'))
      expect(csv.suggestedFilename()).toBe(`5k-rubric-${language}.csv`)
      const rows = (await textOf(csv)).trim().split('\r\n')
      expect(rows).toHaveLength(15)
      expect(rows[1]).toContain(text.rules['01'].rule)

      await reviewRow(page, '01', text).choose('met')
      const report = await saveFrom(page, text.review.report, page.locator('#summary'))
      expect(report.suggestedFilename()).toBe(`5k-review-a-${language}.md`)
      expect(await textOf(report)).toContain(text.review.provisional)

      await page.getByRole('radio', { name: text.agreement.simulated }).check()
      const agreement = await saveFrom(page, text.agreement.report)
      expect(await textOf(agreement)).toContain(text.report.simulated)
    })
  })

for (const language of LOCALES)
  test.describe(`${LOCALE_NAMES[language]} on paper`, () => {
    test.use({ language })

    test('the whole comparison prints on one page, whatever is on screen', async ({ page, home, text }) => {
      await page.goto(home)
      await page.locator('#compare').getByRole('radio', { name: text.compare.views.original, exact: true }).check()
      await page.emulateMedia({ media: 'print' })
      const rows = page.locator('[id^="rule-"]:not([id$="-details"])')
      await expect(rows.filter({ visible: true })).toHaveCount(14)
      await expect(page.locator('#rule-14').getByText(text.rules['14'].test)).toBeVisible()
      await expect(page.locator('#lab')).toBeHidden()
      await expect(page.locator('#review')).toBeHidden()
      for (const format of ['Letter', 'A4'] as const) {
        const pdf = await page.pdf({ format, landscape: true, printBackground: true })
        expect(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)).toHaveLength(1)
      }
    })

    test('the one-page sheet shows every rule and serves a 2400 by 1600 image', async ({ page, home, text, request }) => {
      await page.goto(`${home}?view=sheet`)
      const sheet = page.locator('#sheet')
      await expect(sheet.getByRole('row')).toHaveCount(15)
      await expect(sheet).toContainText(text.sheet.total(545))
      const [frame, last, title, head] = await Promise.all(
        [sheet, sheet.getByRole('row').last(), sheet.locator('h1'), sheet.locator('header')].map((part) => part.boundingBox()),
      )
      if (!frame || !last || !title || !head) throw new Error('The sheet did not render.')
      expect(last.y + last.height).toBeLessThan(frame.y + frame.height)
      expect(title.y + title.height).toBeLessThan(head.y + head.height)
      expect(frame.width / frame.height).toBeCloseTo(1.5, 2)
      const spills = await sheet.locator('td, th, dt, dd, h1').evaluateAll((cells) =>
        cells.filter((cell) => cell.scrollWidth > cell.clientWidth + 1 && getComputedStyle(cell).display !== 'inline').map((cell) => cell.textContent),
      )
      expect(spills).toEqual([])

      const link = page.getByRole('link', { name: text.sheet.png })
      const address = await link.evaluate((element) => (element as HTMLAnchorElement).href)
      expect(sizeOfPng(await (await request.get(address)).body())).toEqual([2400, 1600])

      await page.getByRole('link', { name: text.sheet.back }).click()
      await expect(page.locator('#compare')).toBeInViewport()
      await expect(page.locator('html')).toHaveAttribute('lang', LOCALE_TAGS[language])
    })
  })

test('the menu changes every word and keeps the run, the review and the place', async ({ page }) => {
  const { zh } = await import('../src/i18n/zh.ts')
  await page.goto('?day=2&start=2245&min=30&early5k=1')
  await expect(lab(page).net).toHaveText('425')
  await reviewRow(page, '01').choose('met')
  await reviewRow(page, '01').note.fill('Weeks 1 to 4')

  const button = page.getByRole('button', { name: 'Language: English' })
  await button.scrollIntoViewIfNeeded()
  await button.click()
  await page.locator('[popover]').getByRole('link', { name: LOCALE_NAMES.zh }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans')
  await expect(page).toHaveURL(/\/zh\/\?day=2&start=2245&min=30&early5k=1$/)
  await expect(page).toHaveTitle(zh.meta.title)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(zh.lab.question)
  await expect(page.locator('[popover]')).toBeHidden()
  await expect(lab(page, zh).net).toHaveText('425')
  await expect(reviewRow(page, '01', zh).choice('met')).toBeChecked()
  await expect(reviewRow(page, '01', zh).note).toHaveValue('Weeks 1 to 4')

  await page.goBack()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What changes when a run starts at 8:45 AM?')
  await expect(reviewRow(page, '01').choice('met')).toBeChecked()
})

test('a second change in the middle of the first one wins, without an error', async ({ page }) => {
  await page.goto('')
  // Load Spanish once, so that later it is there at once and the two changes overlap.
  for (const name of ['Español', 'English'] as const) {
    await page.locator('footer').getByRole('link', { name }).click()
    await expect(page.locator('html')).toHaveAttribute('lang', name === 'English' ? 'en' : 'es')
  }
  await page.evaluate(() => {
    const change = (tag: string) => document.querySelector<HTMLAnchorElement>(`footer [hreflang="${tag}"]`)?.click()
    const start = document.startViewTransition.bind(document)
    // Ask for Spanish while the change to Chinese is held open.
    document.startViewTransition = (draw) => {
      document.startViewTransition = start
      const transition = start(async () => {
        if (typeof draw === 'function') await draw()
        await new Promise((resolve) => setTimeout(resolve, 300))
      })
      change('es')
      return transition
    }
    change('zh-Hans')
  })
  await expect(page.locator('html')).toHaveAttribute('lang', 'es')
  await expect(page).toHaveURL(/\/es\/$/)
})

test('changing the language from the footer leaves the reader at the footer', async ({ page }) => {
  await page.goto('')
  const footer = page.locator('footer')
  await footer.getByRole('link', { name: 'Español' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'es')
  await expect(footer.getByRole('link', { name: 'Español' })).toBeInViewport()
  await expect(footer.getByRole('link', { name: 'Español' })).toBeFocused()
})

test('the menu works from the keyboard', async ({ page }) => {
  await page.goto('')
  const button = page.getByRole('button', { name: 'Language: English' })
  await button.focus()
  await page.keyboard.press('Enter')
  const menu = page.locator('[popover]')
  await expect(menu).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(menu.getByRole('link', { name: 'English' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
  await expect(button).toBeFocused()

  await page.keyboard.press('Enter')
  for (let i = 0; i < 3; i++) await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await expect(page.locator('html')).toHaveAttribute('lang', 'hi')
  await expect(page.locator('[popover]')).toBeHidden()
})

test('a review saved in one language opens in another', async ({ page }) => {
  const { es } = await import('../src/i18n/es.ts')
  await page.goto('es/')
  await reviewRow(page, '12', es).choose('missed')
  await reviewRow(page, '12', es).note.fill('No hay ningún archivo.')
  const file = await saveFrom(page, es.review.json, page.locator('#summary'))

  await page.goto('')
  await page.locator('#summary input[type="file"]').setInputFiles(await file.path())
  await expect(reviewRow(page, '12').choice('missed')).toBeChecked()
  await expect(reviewRow(page, '12').note).toHaveValue('No hay ningún archivo.')
})

test('each language is a link that works on its own', async ({ page, request }) => {
  await page.goto('')
  const links = page.locator('footer nav').getByRole('link')
  await expect(links).toHaveCount(4)
  for (const address of await links.evaluateAll((all) => all.map((link) => (link as HTMLAnchorElement).href)))
    expect((await request.get(address)).status(), address).toBe(200)
})

/** What a browser's own translator does to a page: every piece of text outside a drawing is swapped for two <font> elements, again after each change. */
const translateLikeABrowser = (page: Page) =>
  page.evaluate(() => {
    const make = (tag = 'font') => document.createElement(tag)
    const swap = () => {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
      const loose: Text[] = []
      while (walker.nextNode()) {
        const node = walker.currentNode as Text
        if (node.data.trim() && !node.parentElement?.closest('font, svg, script, style, option, textarea')) loose.push(node)
      }
      for (const node of loose) {
        const outer = make()
        outer.appendChild(make()).textContent = node.data
        node.replaceWith(outer)
      }
    }
    swap()
    new MutationObserver(swap).observe(document.body, { childList: true, characterData: true, subtree: true })
  })

test('everything still works after a browser has translated the page', async ({ page, context }) => {
  const { es } = await import('../src/i18n/es.ts')
  const untouched = await context.newPage()
  for (const copy of [page, untouched]) await copy.goto('')
  await translateLikeABrowser(page)

  const steps: ((copy: Page) => Promise<unknown>)[] = [
    (copy) => lab(copy).day(SATURDAY).check(),
    (copy) => lab(copy).bench.getByRole('button', { name: 'Both penalties' }).click(),
    (copy) => lab(copy).length.fill(''),
    (copy) => copy.getByRole('button', { name: 'Restore example' }).click(),
    (copy) => openEverything(copy),
    (copy) => copy.getByRole('radio', { name: 'Penalties' }).check(),
    (copy) => copy.locator('#compare').getByRole('radio', { name: 'Original', exact: true }).check(),
    (copy) => reviewRow(copy, '01').choose('met'),
    (copy) => reviewRow(copy, '13').choose('triggered'),
    (copy) => reviewRow(copy, '01').note.fill('Weeks 1 to 4'),
    (copy) => copy.getByRole('button', { name: 'Undo' }).click(),
    (copy) => copy.getByRole('radio', { name: 'Your reviews' }).check(),
    (copy) => copy.locator('footer').getByRole('link', { name: 'Español' }).click(),
    (copy) => lab(copy, es).day(SATURDAY).check(),
    (copy) => copy.locator('footer').getByRole('link', { name: 'English' }).click(),
  ]
  const words = (copy: Page) => copy.evaluate(() => document.body.innerText)
  for (const step of steps) {
    for (const copy of [page, untouched]) await step(copy)
    await expect.poll(async () => (await words(page)) === (await words(untouched)), step.toString()).toBe(true)
  }
  expect(await page.locator('font').count()).toBeGreaterThan(500)
})
