import { analyse } from '../domain/agreement.ts'
import { formatPoints, formatScore, isRuleId, RULES, TOTALS } from '../domain/rubric.ts'
import { forFile } from '../i18n/catalogs.ts'
import type { Catalog } from '../i18n/en.ts'
import { type Entries, entryFor, scoreEntries, type Slot, tally, toReview } from '../state/reviews.ts'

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

export function reviewReport(slot: Slot, entries: Entries, text: Catalog): string {
  const t = text.report
  const score = scoreEntries(entries)
  const { decisions, backed } = tally(entries)
  return forFile(`# ${t.title(slot)}

${t.state(score.complete, score.reviewed, score.total)}

${table(
  [t.measure, t.value],
  [
    [t.score(score.complete), text.lab.outOf(formatScore(score.net), score.available)],
    [text.review.earned, String(score.earned)],
    [text.review.deducted, String(score.deductions)],
    [t.range, text.review.range(score.low, score.high)],
    [t.backed, text.review.count(backed, decisions)],
  ],
)}

## ${t.decisions}

${table(
  [t.rule, text.sheet.check, text.sheet.rule, t.worth, t.decision, t.points, t.evidence],
  RULES.map((rule, i) => {
    const { status, note } = entryFor(entries, rule.id)
    const { label, rule: wording } = text.rules[rule.id]
    const points = status === 'unreviewed' ? t.pending : formatPoints(score.results[i]?.points ?? 0)
    return [rule.id, label, wording, formatPoints(rule.weight), text.status[status], points, plainMarkdown(note) || t.noneNoted]
  }),
)}

${t.scoring(TOTALS.available)}
`)
}

export function agreementReport(a: Entries, b: Entries, simulated: boolean, text: Catalog): string {
  const t = text.report
  const result = analyse(RULES, toReview(a), toReview(b))
  const share = result.fraction === null ? t.noShared : t.match(result.agreed, result.shared)
  const evidence = (entries: Entries, id: string) => plainMarkdown(entryFor(entries, id).note) || t.noneNoted
  return forFile(`# ${t.agreementTitle}
${simulated ? `\n${t.simulated}\n` : ''}
${table(
  [t.measure, t.value],
  [
    [t.agreement, share],
    [text.agreement.kappa, result.kappa === null ? t.noKappa : text.decimal(result.kappa)],
    [t.gap, formatPoints(result.gap)],
  ],
)}

${t.limit}

## ${text.agreement.list}

${
  result.differences.length
    ? table(
        [t.rule, text.sheet.rule, text.review.name('A'), t.evidenceOf('A'), text.review.name('B'), t.evidenceOf('B'), t.delta],
        result.differences.map(({ id, a: statusA, b: statusB, delta }) => [
          id,
          isRuleId(id) ? text.rules[id].rule : '',
          text.status[statusA],
          evidence(a, id),
          text.status[statusB],
          evidence(b, id),
          formatPoints(delta),
        ]),
      )
    : t.none
}
`)
}
