import { type Criterion, isPenalty } from '../domain/rubric.ts'

type Cell = string | number | null

/** RFC 4180 quoting. Text that a spreadsheet would run as a formula is prefixed so it stays text. */
export function csvCell(value: Cell): string {
  if (value === null) return ''
  if (typeof value === 'number') return String(value)
  const text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return /[",\r\n]|^\s|\s$/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

export const toCsv = (rows: readonly (readonly Cell[])[]) => rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n'

/** The byte order mark tells Excel to read curly quotes as UTF-8. */
export function rubricCsv(rules: readonly Criterion[]): string {
  const header = ['id', 'check', 'draft_criterion', 'revised_rule', 'points', 'type', 'basis', 'category', 'rationale']
  const rows = rules.map((rule) => [
    rule.id,
    rule.label,
    rule.draft,
    rule.rule,
    rule.weight,
    isPenalty(rule) ? 'Added penalty' : 'Revised criterion',
    rule.basis,
    rule.category,
    rule.rationale,
  ])
  return `\uFEFF${toCsv([header, ...rows])}`
}
