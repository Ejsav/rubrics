import type { Status } from '../../kit/scoring.ts'
import { ruleById, RULES } from '../domain/rubric.ts'
import {
  choicesFor,
  type Entries,
  type Entry,
  entryFor,
  NOTE_LIMIT,
  scoreEntries,
  type Slot,
} from '../state/reviews.ts'

const FORMAT = '5k-rubric-lab/review'
const VERSION = 1
const MAX_FILE_CHARACTERS = 100_000

export function encodeReview(slot: Slot, entries: Entries, exportedAt: Date): string {
  const score = scoreEntries(entries)
  const file = {
    format: FORMAT,
    version: VERSION,
    review: slot,
    exportedAt: exportedAt.toISOString(),
    status: score.complete ? 'complete' : 'provisional',
    score: {
      net: score.net,
      available: score.available,
      earned: score.earned,
      deductions: score.deductions,
      reviewed: score.reviewed,
      total: score.total,
      possible: { low: score.low, high: score.high },
    },
    decisions: RULES.map((rule, i) => {
      const { status, note } = entryFor(entries, rule.id)
      return {
        id: rule.id,
        check: rule.label,
        rule: rule.rule,
        weight: rule.weight,
        status,
        points: score.results[i]?.points ?? 0,
        evidence: note,
      }
    }),
  }
  return `${JSON.stringify(file, null, 2)}\n`
}

export type LoadResult = { ok: true; entries: Entries } | { ok: false; error: string }

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * Reads a downloaded review back in. Scores in the file are ignored and worked
 * out again, and one bad row rejects the file so a review is never half loaded.
 */
export function decodeReview(text: string): LoadResult {
  const refuse = (error: string): LoadResult => ({ ok: false, error })
  if (text.length > MAX_FILE_CHARACTERS) return refuse('That file is too large to be a review from this page.')

  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return refuse('That file is not valid JSON.')
  }
  if (!isRecord(data) || data.format !== FORMAT || !Array.isArray(data.decisions))
    return refuse('That file is not a review downloaded from this page.')
  if (data.version !== VERSION) return refuse('That review was saved by a different version of this page.')

  const entries: Record<string, Entry> = {}
  const seen = new Set<string>()
  for (const row of data.decisions as unknown[]) {
    if (!isRecord(row) || typeof row.id !== 'string') return refuse('A row in that file has no rule number.')
    const { id, status, evidence = '', weight } = row
    if (!RULES.some((rule) => rule.id === id)) return refuse(`Rule ${id.slice(0, 12)} is not in this rubric.`)
    if (seen.has(id)) return refuse(`Rule ${id} appears twice in that file.`)
    seen.add(id)
    const rule = ruleById(id)
    if (weight !== rule.weight) return refuse(`Rule ${id} has a different point value in that file.`)
    if (!(choicesFor(rule) as readonly unknown[]).includes(status)) return refuse(`Rule ${id} has a status that does not apply to it.`)
    if (typeof evidence !== 'string' || evidence.length > NOTE_LIMIT)
      return refuse(`The evidence for rule ${id} is missing or longer than ${NOTE_LIMIT} characters.`)
    if (status !== 'unreviewed' || evidence) entries[id] = { status: status as Status, note: evidence }
  }
  if (!Object.keys(entries).length) return refuse('That review has no decisions or evidence in it.')
  return { ok: true, entries }
}
