// Writes one finished page per language: its title and share tags, and the starting example as HTML.
// The page can then be read before any script runs, and by anything that never runs scripts at all.
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { fileName, homeFrom, linkTo, LOCALE_TAGS, LOCALES, render } from '../node_modules/.tmp/ssr/entry-server.js'

const dist = new URL('../dist/', import.meta.url)
const template = await readFile(new URL('index.html', dist), 'utf8')
const assets = await readdir(new URL('assets/', dist))

// Link previews need absolute addresses, but the host is only known at build time. Use SITE_URL, or the
// production host Vercel provides. Without either, a local build falls back to relative image paths.
const { SITE_URL, VERCEL_PROJECT_PRODUCTION_URL: host } = process.env
const site = (SITE_URL ?? (host ? `https://${host}` : '')).replace(/\/*$/, '/').replace(/^\/$/, '')

const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;')
const meta = (kind, name, content) => `<meta ${kind}="${name}" content="${escape(content)}" />`
const link = (rel, href, rest = '') => `<link rel="${rel}" href="${escape(href)}"${rest} />`

function replaceOnce(html, from, to) {
  if (html.split(from).length !== 2) throw new Error(`dist/index.html should contain ${from} exactly once.`)
  return html.replace(from, () => to)
}

/** Files only one language needs. Asking for them early keeps the page from redrawing when they arrive. */
function ownFiles(locale) {
  const find = (name) => {
    const file = assets.find((asset) => asset.startsWith(`${name}-`))
    if (!file) throw new Error(`dist/assets has no ${name}.`)
    return `./assets/${file}`
  }
  return [
    ...(locale === 'en' ? [] : [link('modulepreload', find(locale), ' crossorigin')]),
    ...(locale === 'hi'
      ? ['400', '600'].map((weight) =>
          link('preload', find(`poppins-devanagari-${weight}`), ' as="font" type="font/woff2" crossorigin'),
        )
      : []),
  ]
}

function headOf(locale, words) {
  const image = `${site || './'}${fileName('social-preview', 'png', locale)}`
  const address = (target) => `${site}${linkTo(target, 'en').slice(2)}`
  return [
    `<title>${escape(words.title)}</title>`,
    meta('name', 'description', words.description),
    meta('property', 'og:type', 'website'),
    meta('property', 'og:site_name', '5K Rubric Lab'),
    meta('property', 'og:title', words.shareTitle),
    meta('property', 'og:description', words.shareDescription),
    meta('property', 'og:image', image),
    meta('property', 'og:image:type', 'image/png'),
    meta('property', 'og:image:width', '2400'),
    meta('property', 'og:image:height', '1260'),
    meta('property', 'og:image:alt', words.imageAlt),
    meta('name', 'twitter:card', 'summary_large_image'),
    meta('name', 'twitter:image', image),
    ...(site
      ? [
          meta('property', 'og:url', address(locale)),
          link('canonical', address(locale)),
          ...LOCALES.map((other) => link('alternate', address(other), ` hreflang="${LOCALE_TAGS[other]}"`)),
          link('alternate', address('en'), ' hreflang="x-default"'),
        ]
      : []),
    ...ownFiles(locale),
  ].join('\n    ')
}

const noScript = (words) => `<noscript>
      <p style="margin: 0; padding: 0.75rem 1rem; background: #c3f566; color: #112b33">${escape(words)}</p>
    </noscript>`

for (const locale of LOCALES) {
  const { html, meta: words } = await render(locale)
  if (!html.includes('485')) throw new Error(`The ${locale} page is missing the Monday score.`)

  let page = replaceOnce(template, '<html lang="en">', `<html lang="${LOCALE_TAGS[locale]}">`)
  page = replaceOnce(page, /<!-- scripts\/prerender.*?<title>.*?<\/title>/s, headOf(locale, words))
  // Every page but the English one sits a folder deeper.
  page = page.replaceAll('="./', `="${homeFrom(locale)}`)
  page = replaceOnce(page, '<div id="root"></div>', `${noScript(words.noScript)}\n    <div id="root">${html}</div>`)

  const folder = new URL(linkTo(locale, 'en'), dist)
  await mkdir(folder, { recursive: true })
  await writeFile(new URL('index.html', folder), page)
  console.log(`Prerendered ${linkTo(locale, 'en').slice(1)} (${Math.round(page.length / 1024)} kB)`)
}
