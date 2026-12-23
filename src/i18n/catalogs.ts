import { type Catalog, en } from './en.ts'
import type { Locale } from './locale.ts'

/** English ships with the page. The others are separate files, fetched only when someone reads them. */
export async function loadCatalog(locale: Locale): Promise<Catalog> {
  switch (locale) {
    case 'en':
      return en
    case 'zh':
      return (await import('./zh.ts')).zh
    case 'hi':
      return (await import('./hi.ts')).hi
    case 'es':
      return (await import('./es.ts')).es
  }
}

function tieAll(value: unknown, tie: (text: string) => string): unknown {
  if (typeof value === 'string') return tie(value)
  if (typeof value === 'function') return (...args: unknown[]) => tieAll((value as (...args: unknown[]) => unknown)(...args), tie)
  if (Array.isArray(value)) return value.map((item) => tieAll(item, tie))
  if (typeof value === 'object' && value !== null)
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, tieAll(item, tie)]))
  return value
}

/** For the screen: numbers stay on the same line as the word they belong to. */
export const forScreen = (catalog: Catalog): Catalog => tieAll(catalog, catalog.tie) as Catalog

/** For files: ordinary spaces again, so a search for "9 AM" finds it. */
export const forFile = (text: string) => text.replaceAll('\u00A0', ' ')
