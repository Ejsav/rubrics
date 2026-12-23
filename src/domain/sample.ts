import type { Status } from '../../kit/scoring.ts'
import type { Entries, Reviews } from '../state/reviews.ts'
import type { RuleId } from './rubric.ts'

/**
 * Two invented reviews of an invented plan. They exist to show what a disagreement
 * looks like, are labeled as simulated wherever they appear, and never touch real edits.
 * The notes are part of each language file.
 */
const A: Record<RuleId, Status> = {
  '01': 'met',
  '02': 'met',
  '03': 'met',
  '04': 'met',
  '05': 'met',
  '06': 'met',
  '07': 'met',
  '08': 'met',
  '09': 'met',
  '10': 'met',
  '11': 'met',
  '12': 'missed',
  '13': 'triggered',
  '14': 'clear',
}

const B: Record<RuleId, Status> = {
  '01': 'met',
  '02': 'met',
  '03': 'missed',
  '04': 'met',
  '05': 'unreviewed',
  '06': 'met',
  '07': 'missed',
  '08': 'met',
  '09': 'met',
  '10': 'met',
  '11': 'met',
  '12': 'missed',
  '13': 'clear',
  '14': 'clear',
}

export type SampleNotes = Partial<Record<RuleId, string>>

const withNotes = (statuses: Record<RuleId, Status>, notes: SampleNotes): Entries =>
  Object.fromEntries(
    Object.entries(statuses)
      .filter(([, status]) => status !== 'unreviewed')
      .map(([id, status]) => [id, { status, note: notes[id as RuleId] ?? '' }]),
  )

export const simulatedReviews = (notes: { a: SampleNotes; b: SampleNotes }): Reviews => ({
  A: withNotes(A, notes.a),
  B: withNotes(B, notes.b),
})
