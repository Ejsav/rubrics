import type { Locale } from '../i18n/locale.ts'

/** 5k-rubric.csv in English, 5k-rubric-es.csv in Spanish. */
export const fileName = (name: string, extension: string, locale: Locale) =>
  `${name}${locale === 'en' ? '' : `-${locale}`}.${extension}`

/** Saves text or a blob as a file, entirely in the browser. */
export function download(name: string, contents: string | Blob, type = 'text/plain'): void {
  const blob = typeof contents === 'string' ? new Blob([contents], { type: `${type};charset=utf-8` }) : contents
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  // Safari needs the URL to outlive the click.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
