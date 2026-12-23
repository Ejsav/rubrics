import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import vercel from './vercel.json' with { type: 'json' }

/**
 * Link scrapers need absolute image URLs, but the deployment host is unknown
 * until build time. Use SITE_URL, or the production host Vercel exposes, and
 * fall back to relative paths so a local build still works.
 */
function socialMeta(): Plugin {
  const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL
  const configured = process.env.SITE_URL ?? (vercelHost ? `https://${vercelHost}` : '')
  const site = configured ? `${configured.replace(/\/+$/, '')}/` : ''
  const property = (name: string, content: string) => ({
    tag: 'meta',
    attrs: { property: name, content },
    injectTo: 'head' as const,
  })
  return {
    name: 'social-meta',
    transformIndexHtml: () => [
      property('og:image', `${site || './'}social-preview.png`),
      { tag: 'meta', attrs: { name: 'twitter:image', content: `${site || './'}social-preview.png` }, injectTo: 'head' },
      ...(site
        ? [
            property('og:url', site),
            { tag: 'link', attrs: { rel: 'canonical', href: site }, injectTo: 'head' as const },
          ]
        : []),
    ],
  }
}

/** The preview server sends the production headers, so the browser tests run under the same content policy. */
const headers = Object.fromEntries(
  vercel.headers.filter((rule) => rule.source === '/(.*)').flatMap((rule) => rule.headers.map(({ key, value }) => [key, value])),
)

export default defineConfig({
  // Relative asset paths let the same build run at a domain root or a subpath.
  base: './',
  // One page, no client-side routes: unknown paths should be a 404 here, as they are on a static host.
  appType: 'mpa',
  plugins: [react(), socialMeta()],
  build: { assetsInlineLimit: 0 },
  preview: { headers },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
})
