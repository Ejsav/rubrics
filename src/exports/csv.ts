import { isPenalty, RULES } from '../domain/rubric.ts'
import { forFile } from '../i18n/catalogs.ts'
import type { Catalog } from '../i18n/en.ts'

type Cell = string | number | null

/** RFC 4180 quoting. Text that a spreadsheet would run as a formula is prefixed so it stays text. */
export function csvCell(value: Cell): string {
  if (value === null) return ''
  if (typeof value === 'number') return String(value)
  const text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return /[",\r\n]|^\s|\s$/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

export const toCsv = (rows: readonly (readonly Cell[])[]) => rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n'

/** The byte order mark tells Excel to read the text as UTF-8. */
export function rubricCsv(text: Catalog): string {
  const rows = RULES.map((rule) => {
    const { label, draft, rule: revised, rationale } = text.rules[rule.id]
    const type = isPenalty(rule) ? text.csv.penalty : text.csv.revised
    return [rule.id, label, draft, revised, rule.weight, type, text.basis[rule.basis], text.category[rule.category], rationale]
  })
  return `\uFEFF${forFile(toCsv([text.csv.header, ...rows]))}`
}
