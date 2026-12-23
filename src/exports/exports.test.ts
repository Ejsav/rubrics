import { describe, expect, it } from 'vitest'
import { RULES } from '../domain/rubric.ts'
import { en } from '../i18n/en.ts'
import type { Entries } from '../state/reviews.ts'
import { csvCell, rubricCsv, toCsv } from './csv.ts'
import { agreementReport, plainMarkdown, reviewReport } from './report.ts'
import { decodeReview, encodeReview } from './reviewFile.ts'

/** A small RFC 4180 reader, so the CSV is checked by parsing it and not by matching strings. */
function readCsv(text: string): string[][] {
  const rows: string[][] = [[]]
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const char = text.charAt(i)
    if (quoted) {
      if (char !== '"') cell += char
      else if (text[i + 1] === '"') cell += text.charAt(i++)
      else quoted = false
    } else if (char === '"') quoted = true
    else if (char === ',' || char === '\n') {
      rows.at(-1)?.push(cell)
      cell = ''
      if (char === '\n') rows.push([])
    } else if (char !== '\r') cell += char
  }
  return rows.slice(0, -1)
}

describe('CSV', () => {
  it('returns every rule unchanged after a round trip', () => {
    const [, ...rows] = readCsv(rubricCsv(en).slice(1))
    expect(rows).toHaveLength(14)
    rows.forEach((row, i) => {
      const rule = RULES[i]
      expect([row[0], row[2], row[3], row[4], row[8]]).toEqual([
        rule?.id,
        rule?.draft ?? '',
        rule?.rule,
        String(rule?.weight),
        rule?.rationale,
      ])
    })
  })

  it('quotes commas, quotes, line breaks and edge spaces', () => {
    const tricky = ['a,b', 'say "hi"', 'two\nlines', ' edge ', 'plain']
    expect(readCsv(toCsv([tricky]))).toEqual([tricky])
    expect(csvCell('say "hi"')).toBe('"say ""hi"""')
  })

  it('defuses formulas but keeps negative numbers', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`)
    expect(csvCell('@cmd')).toBe("'@cmd")
    expect(csvCell(-40)).toBe('-40')
  })
})

const entries: Entries = {
  '01': { status: 'met', note: 'Weeks 1–4, "nothing" after <b>day 28</b>\nsecond line' },
  '13': { status: 'triggered', note: '' },
  '05': { status: 'unreviewed', note: 'Check week 3' },
}
const when = new Date('2026-01-05T12:00:00Z')

describe('review files', () => {
  it('loads what it saved', () => {
    expect(decodeReview(encodeReview('B', entries, when))).toEqual({ ok: true, entries })
  })

  it('describes the score and marks unfinished work provisional', () => {
    const file = JSON.parse(encodeReview('A', entries, when)) as { status: string; score: unknown; decisions: unknown[] }
    expect(file.status).toBe('provisional')
    expect(file.score).toEqual({
      net: 40,
      available: 545,
      earned: 80,
      deductions: 40,
      reviewed: 2,
      total: 14,
      possible: { low: -40, high: 505 },
    })
    expect(file.decisions).toHaveLength(14)
  })

  const altered = (change: (rows: Record<string, unknown>[]) => void, top: object = {}) => {
    const file = JSON.parse(encodeReview('A', entries, when)) as { decisions: Record<string, unknown>[] }
    change(file.decisions)
    return JSON.stringify({ ...file, ...top })
  }
  const first = (change: object) => altered((rows) => Object.assign(rows[0] ?? {}, change))

  it.each([
    ['broken JSON', '{'],
    ['another JSON file', '{"a":1}'],
    ['a newer version', altered(() => undefined, { version: 2 })],
    ['an unknown rule', first({ id: '99' })],
    ['a repeated rule', first({ id: '02', weight: 90 })],
    ['a changed weight', first({ weight: 800 })],
    ['a penalty status on a positive rule', first({ status: 'triggered' })],
    ['an invented status', first({ status: '__proto__' })],
    ['a note that is not text', first({ evidence: { html: 'x' } })],
    ['a note that is too long', first({ evidence: 'x'.repeat(501) })],
    ['an oversized file', `"${'x'.repeat(100_001)}"`],
    ['an empty review', encodeReview('A', {}, when)],
  ])('refuses %s', (_, text) => {
    const result = decodeReview(text)
    expect(result.ok).toBe(false)
    expect(result.ok ? '' : en.loadError(result.error)).toMatch(/\.$/)
  })

  it('works scores out again and ignores the ones in the file', () => {
    const result = decodeReview(altered(() => undefined, { score: { net: 545 } }))
    expect(result).toEqual({ ok: true, entries })
  })
})

describe('reports', () => {
  it('prints notes as plain text', () => {
    expect(plainMarkdown('![x](http://a.b) | <img src=x>\n# hi')).toBe(
      '\\!\\[x\\]\\(http\\:\\/\\/a\\.b\\) \\| &lt;img src=x\\> / \\# hi',
    )
    const report = reviewReport('A', entries, en)
    expect(report).toContain('**Provisional.** 2 of 14 rules reviewed by hand.')
    expect(report).not.toContain('<b>')
    const rows = report.split('\n').filter((line) => /^\| \d\d /.test(line))
    expect(rows).toHaveLength(14)
    for (const row of rows) expect(row.match(/(?<!\\)\|/g)).toHaveLength(8)
  })

  it('labels a simulated comparison as simulated', () => {
    const b: Entries = { '01': { status: 'missed', note: 'Six weeks' } }
    expect(agreementReport(entries, b, true, en)).toContain('Simulated example')
    const real = agreementReport(entries, b, false, en)
    expect(real).not.toContain('Simulated')
    expect(real).toContain('0 of 1 shared decisions match')
    expect(real).toContain('−80')
  })
})
