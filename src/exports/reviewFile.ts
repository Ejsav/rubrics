import type { Status } from '../../kit/scoring.ts'
import { isRuleId, ruleById, RULES } from '../domain/rubric.ts'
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

/** Why a file was refused. Each language turns this into a sentence. */
export type LoadError =
  | { kind: 'too-large' | 'not-json' | 'not-review' | 'version' | 'no-rule' | 'empty' }
  | { kind: 'unknown-rule' | 'twice' | 'weight' | 'status'; id: string }
  | { kind: 'evidence'; id: string; limit: number }

export type LoadResult = { ok: true; entries: Entries } | { ok: false; error: LoadError }

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * Reads a downloaded review back in. Scores in the file are ignored and worked
 * out again, and one bad row rejects the file so a review is never half loaded.
 */
export function decodeReview(text: string): LoadResult {
  const refuse = (error: LoadError): LoadResult => ({ ok: false, error })
  if (text.length > MAX_FILE_CHARACTERS) return refuse({ kind: 'too-large' })

  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return refuse({ kind: 'not-json' })
  }
  if (!isRecord(data) || data.format !== FORMAT || !Array.isArray(data.decisions))
    return refuse({ kind: 'not-review' })
  if (data.version !== VERSION) return refuse({ kind: 'version' })

  const entries: Record<string, Entry> = {}
  const seen = new Set<string>()
  for (const row of data.decisions as unknown[]) {
    if (!isRecord(row) || typeof row.id !== 'string') return refuse({ kind: 'no-rule' })
    const { id, status, evidence = '', weight } = row
    if (!isRuleId(id)) return refuse({ kind: 'unknown-rule', id: id.slice(0, 12) })
    if (seen.has(id)) return refuse({ kind: 'twice', id })
    seen.add(id)
    const rule = ruleById(id)
    if (weight !== rule.weight) return refuse({ kind: 'weight', id })
    if (!(choicesFor(rule) as readonly unknown[]).includes(status)) return refuse({ kind: 'status', id })
    if (typeof evidence !== 'string' || evidence.length > NOTE_LIMIT)
      return refuse({ kind: 'evidence', id, limit: NOTE_LIMIT })
    if (status !== 'unreviewed' || evidence) entries[id] = { status: status as Status, note: evidence }
  }
  if (!Object.keys(entries).length) return refuse({ kind: 'empty' })
  return { ok: true, entries }
}
