import { describe, expect, it } from 'vitest'
import { loadCatalog } from '../i18n/catalogs.ts'
import { LOCALES } from '../i18n/locale.ts'
import { breakable } from './slide.ts'

describe('line breaks on slides', () => {
  it('breaks spaced languages between words, and never at a no-break space', () => {
    expect(breakable('Runs into work')).toEqual(['Runs ', 'into ', 'work'])
    expect(breakable('ends 9\u00A0AM')).toEqual(['ends ', '9\u00A0AM'])
  })

  it('breaks Chinese between characters but keeps marks, digits and Latin words whole', () => {
    expect(breakable('规则 09：“休息”，5K。')).toEqual(['规', '则 ', '09：', '“休', '息”，', '5K。'])
  })

  it.each(LOCALES)('loses nothing and starts no line with a closing mark in %s', async (locale) => {
    const text = await loadCatalog(locale)
    for (const sentence of [text.lab.question, text.learned.lesson, text.prompt, ...Object.values(text.rules).map(({ rule }) => rule)]) {
      const parts = breakable(sentence.replaceAll('\n', ' '))
      expect(parts.join('')).toBe(sentence.replaceAll('\n', ' '))
      expect(parts.filter((part) => /^[，。、；：？！”’）》।]/.test(part))).toEqual([])
      expect(parts.filter((part) => /[“‘（《]$/.test(part.trimEnd()))).toEqual([])
    }
  })
})
