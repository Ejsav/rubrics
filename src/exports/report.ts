import { analyse } from '../domain/agreement.ts'
import { formatPoints, formatScore, ruleById, RULES, TOTALS } from '../domain/rubric.ts'
import { describeRange, type Entries, entryFor, scoreEntries, type Slot, STATUS_LABELS, tally, toReview } from '../state/reviews.ts'

/** Notes are typed by people, so every character that Markdown or HTML would act on is escaped. */
export const plainMarkdown = (text: string) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replace(/[\\`*_{}[\]()#+\-.!|>~:/@]/g, '\\$&')
    .replace(/\s*\r?\n\s*/g, ' / ')
    .trim()

const table = (header: string[], rows: string[][]) =>
  [header, header.map(() => '---'), ...rows].map((cells) => `| ${cells.join(' | ')} |`).join('\n')

export function reviewReport(slot: Slot, entries: Entries): string {
  const score = scoreEntries(entries)
  const { decisions, backed } = tally(entries)
  const state = score.complete ? 'Complete' : 'Provisional'
  return `# 5K Rubric Lab: Review ${slot}

**${state}.** ${score.reviewed} of ${score.total} rules reviewed by hand.

${table(
  ['Measure', 'Value'],
  [
    [score.complete ? 'Score' : 'Score so far', `${formatScore(score.net)} of ${score.available}`],
    ['Earned', String(score.earned)],
    ['Deducted', String(score.deductions)],
    ['Possible range', describeRange(score)],
    ['Decisions with evidence', `${backed} of ${decisions}`],
  ],
)}

## Decisions

${table(
  ['Rule', 'Check', 'Scoring rule', 'Worth', 'Decision', 'Points', 'Evidence'],
  RULES.map((rule, i) => {
    const { status, note } = entryFor(entries, rule.id)
    const points = status === 'unreviewed' ? 'Pending' : formatPoints(score.results[i]?.points ?? 0)
    return [rule.id, rule.label, rule.rule, formatPoints(rule.weight), STATUS_LABELS[status], points, plainMarkdown(note) || 'None noted']
  }),
)}

Award each positive weight once when verified. Apply each penalty at most once. The highest possible score is ${TOTALS.available}.
`
}

export function agreementReport(a: Entries, b: Entries, options: { simulated: boolean }): string {
  const result = analyse(RULES, toReview(a), toReview(b))
  const share = result.fraction === null ? 'No shared decisions' : `${result.agreed} of ${result.shared} shared decisions match`
  const kappa = result.kappa === null ? 'Undefined for these decisions' : result.kappa.toFixed(2)
  return `# 5K Rubric Lab: agreement between reviews A and B
${options.simulated ? '\n**Simulated example.** These decisions were written to show how a disagreement looks. They are not real reviewers.\n' : ''}
${table(
  ['Measure', 'Value'],
  [
    ['Agreement', share],
    ['Cohen’s kappa', kappa],
    ['Score gap on shared rules (B minus A)', formatPoints(result.gap)],
  ],
)}

With so few decisions, kappa describes this pair of reviews. It does not estimate reviewer reliability.

## Disagreements

${
  result.differences.length
    ? table(
        ['Rule', 'Scoring rule', 'Review A', 'Evidence A', 'Review B', 'Evidence B', 'Points, B minus A'],
        result.differences.map(({ id, a: statusA, b: statusB, delta }) => [
          id,
          ruleById(id).rule,
          STATUS_LABELS[statusA],
          plainMarkdown(entryFor(a, id).note) || 'None noted',
          STATUS_LABELS[statusB],
          plainMarkdown(entryFor(b, id).note) || 'None noted',
          formatPoints(delta),
        ]),
      )
    : 'None.'
}
`
}
