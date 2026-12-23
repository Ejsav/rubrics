import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import { LOCALES } from './src/i18n/locale.ts'
import vercel from './vercel.json' with { type: 'json' }

/** The build writes a page for every language. In development they all share index.html. */
const languagePages: Plugin = {
  name: 'language-pages',
  configureServer(server) {
    const folder = new RegExp(`^/(?:${LOCALES.join('|')})/(?=$|\\?)`)
    server.middlewares.use((request, _, next) => {
      if (request.url) request.url = request.url.replace(folder, '/')
      next()
    })
  },
}

/** The preview server sends the production headers, so the browser tests run under the same content policy. */
const headers = Object.fromEntries(
  vercel.headers.filter((rule) => rule.source === '/(.*)').flatMap((rule) => rule.headers.map(({ key, value }) => [key, value])),
)

export default defineConfig({
  // Relative asset paths let the same build run at a domain root or a subpath.
  base: './',
  // Each language is a page and there are no other routes: unknown paths should be a 404 here, as on a static host.
  appType: 'mpa',
  plugins: [react(), languagePages],
  build: { assetsInlineLimit: 0 },
  preview: { headers },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
})
