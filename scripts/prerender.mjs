// Writes the starting example into dist/index.html, so the page can be read before
// any script runs, and by anything that never runs scripts at all.
import { readFile, writeFile } from 'node:fs/promises'
import { render } from '../node_modules/.tmp/ssr/entry-server.js'

const file = new URL('../dist/index.html', import.meta.url)
const slot = '<div id="root"></div>'
const html = await readFile(file, 'utf8')
if (!html.includes(slot)) throw new Error(`dist/index.html has no ${slot} to fill.`)

const page = render()
if (!page.includes('485')) throw new Error('The prerendered page is missing the Monday score.')
await writeFile(file, html.replace(slot, () => `<div id="root">${page}</div>`))
console.log(`Prerendered the starting example (${Math.round(page.length / 1024)} kB of HTML).`)
