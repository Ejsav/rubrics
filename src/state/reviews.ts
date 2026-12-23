import { evaluate, type Review, type Status } from '../../kit/scoring.ts'
import { formatScore, isPenalty, ruleById, RULES } from '../domain/rubric.ts'
import { begin, current, type History, record, travel } from './history.ts'

export type Slot = 'A' | 'B'
export const SLOTS: readonly Slot[] = ['A', 'B']

export type Entry = { status: Status; note: string }
export type Entries = Readonly<Record<string, Entry>>
export type Reviews = Readonly<Record<Slot, Entries>>

export const NOTE_LIMIT = 500
const BLANK: Entry = { status: 'unreviewed', note: '' }
const NO_REVIEWS: Reviews = { A: {}, B: {} }

export type Change =
  | { type: 'decide'; slot: Slot; id: string; status: Status }
  /** `edit` groups keystrokes from one visit to a note into a single step. */
  | { type: 'note'; slot: Slot; id: string; note: string; edit: string }
  | { type: 'reset'; slot: Slot }
  | { type: 'load'; slot: Slot; entries: Entries }

export type ReviewHistory = History<Reviews, Change>
export type Workspace = { slot: Slot; history: ReviewHistory }
export type WorkspaceAction = Change | { type: 'switch'; slot: Slot } | { type: 'travel'; cursor: number }

export const startWorkspace = (): Workspace => ({ slot: 'A', history: begin(NO_REVIEWS) })

export const entryFor = (entries: Entries, id: string): Entry => entries[id] ?? BLANK

/** Status choices for a rule, in display order. */
export const choicesFor = (rule: { weight: number }): readonly Status[] =>
  isPenalty(rule) ? ['clear', 'triggered', 'unreviewed'] : ['met', 'missed', 'unreviewed']

export const STATUS_LABELS: Record<Status, string> = {
  met: 'Met',
  missed: 'Missed',
  clear: 'Clear',
  triggered: 'Triggered',
  unreviewed: 'Unreviewed',
}

/** Keeps only what the scoring engine needs. Notes never reach it. */
export const toReview = (entries: Entries): Review =>
  Object.fromEntries(Object.entries(entries).map(([id, { status }]) => [id, status]))

export const scoreEntries = (entries: Entries) => evaluate(RULES, toReview(entries))

export type Tally = { decisions: number; notes: number; backed: number }

export function tally(entries: Entries): Tally {
  const all = Object.values(entries)
  const noted = all.filter((entry) => entry.note.trim())
  return {
    decisions: all.filter((entry) => entry.status !== 'unreviewed').length,
    notes: noted.length,
    /** Decisions that come with evidence. */
    backed: noted.filter((entry) => entry.status !== 'unreviewed').length,
  }
}

export const hasEdits = (entries: Entries) => Object.keys(entries).length > 0

function applyChange(reviews: Reviews, change: Change): Reviews {
  const entries = reviews[change.slot]
  switch (change.type) {
    case 'reset':
      return hasEdits(entries) ? { ...reviews, [change.slot]: {} } : reviews
    case 'load':
      return { ...reviews, [change.slot]: change.entries }
    case 'decide':
    case 'note': {
      const before = entryFor(entries, change.id)
      const after: Entry =
        change.type === 'decide'
          ? { ...before, status: change.status }
          : { ...before, note: change.note.slice(0, NOTE_LIMIT) }
      if (after.status === before.status && after.note === before.note) return reviews
      // A row with nothing in it is stored as nothing, so "has edits" stays honest.
      const isBlank = after.status === 'unreviewed' && !after.note
      const next: Entries = isBlank
        ? Object.fromEntries(Object.entries(entries).filter(([id]) => id !== change.id))
        : { ...entries, [change.id]: after }
      return { ...reviews, [change.slot]: next }
    }
  }
}

export function reduceWorkspace(state: Workspace, action: WorkspaceAction): Workspace {
  if (action.type === 'switch') return action.slot === state.slot ? state : { ...state, slot: action.slot }

  if (action.type === 'travel') {
    const history = travel(state.history, action.cursor)
    if (history === state.history) return state
    // Show the review that just changed, so an undo is never invisible.
    const undone = action.cursor < state.history.cursor
    const step = history.steps[undone ? action.cursor + 1 : action.cursor]
    return { slot: step?.action?.slot ?? state.slot, history }
  }

  const before = current(state.history).state
  const after = applyChange(before, action)
  if (after === before) return state
  const sameEdit =
    action.type === 'note'
      ? (previous: Change) => previous.type === 'note' && previous.edit === action.edit
      : undefined
  return { ...state, history: record(state.history, after, action, sameEdit) }
}

/** Log line for a change, such as "09 Work hours: Missed". */
export function describeChange(change: Change): string {
  switch (change.type) {
    case 'decide':
      return `${change.id} ${ruleById(change.id).label}: ${STATUS_LABELS[change.status]}`
    case 'note':
      return change.note ? `${change.id} ${ruleById(change.id).label}: evidence noted` : `${change.id} evidence cleared`
    case 'reset':
      return 'Review reset'
    case 'load':
      return 'Review file loaded'
  }
}

export function describeRange(score: { low: number; high: number }): string {
  return score.low === score.high ? formatScore(score.low) : `${formatScore(score.low)} to ${formatScore(score.high)}`
}
