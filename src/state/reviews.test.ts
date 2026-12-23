import { describe, expect, it } from 'vitest'
import { canRedo, canUndo, current } from './history.ts'
import {
  describeRange,
  NOTE_LIMIT,
  reduceWorkspace,
  scoreEntries,
  startWorkspace,
  tally,
  type Workspace,
  type WorkspaceAction,
} from './reviews.ts'

const play = (...actions: WorkspaceAction[]): Workspace => actions.reduce(reduceWorkspace, startWorkspace())
const reviews = (state: Workspace) => current(state.history).state

const met = { type: 'decide', slot: 'A', id: '01', status: 'met' } as const
const triggered = { type: 'decide', slot: 'B', id: '13', status: 'triggered' } as const
const typed = (note: string, edit = 'e1') => ({ type: 'note', slot: 'A', id: '01', note, edit }) as const

describe('review workspace', () => {
  it('keeps the two reviews apart', () => {
    const state = reviews(play(met, triggered))
    expect(state.A).toEqual({ '01': { status: 'met', note: '' } })
    expect(state.B).toEqual({ '13': { status: 'triggered', note: '' } })
  })

  it('scores through the supplied engine', () => {
    const score = scoreEntries(reviews(play(met, { ...triggered, slot: 'A' })).A)
    expect([score.net, score.earned, score.deductions, score.low, score.high, score.complete]).toEqual([40, 80, 40, -40, 505, false])
    expect(describeRange(score)).toBe('−40 to 505')
  })

  it('undoes, redoes and drops the redo tail after a new change', () => {
    const two = play(met, triggered)
    const back = reduceWorkspace(two, { type: 'travel', cursor: 1 })
    expect(reviews(back).B).toEqual({})
    expect(back.slot).toBe('B')
    expect([canUndo(back.history), canRedo(back.history)]).toEqual([true, true])
    expect(reviews(reduceWorkspace(back, { type: 'travel', cursor: 2 }))).toEqual(reviews(two))
    const branched = reduceWorkspace(back, { ...met, status: 'missed' })
    expect(canRedo(branched.history)).toBe(false)
    expect(branched.history.steps).toHaveLength(3)
  })

  it('treats one visit to a note as one step', () => {
    const state = play(met, typed('W'), typed('We'), typed('Week 1'), typed('Week 1 to 4', 'e2'))
    expect(state.history.steps).toHaveLength(4)
    expect(reviews(reduceWorkspace(state, { type: 'travel', cursor: 2 })).A['01']?.note).toBe('Week 1')
  })

  it('does not merge a note into a step that was undone', () => {
    const undone = reduceWorkspace(play(met, typed('W')), { type: 'travel', cursor: 1 })
    const again = reduceWorkspace(undone, typed('X'))
    expect(again.history.steps).toHaveLength(3)
    expect(reviews(again).A['01']).toEqual({ status: 'met', note: 'X' })
  })

  it('ignores changes that change nothing', () => {
    const state = play(met)
    expect(reduceWorkspace(state, met)).toBe(state)
    expect(reduceWorkspace(state, { type: 'reset', slot: 'B' })).toBe(state)
    expect(reduceWorkspace(state, { type: 'travel', cursor: 9 })).toBe(state)
  })

  it('resets one review and can bring it back', () => {
    const state = play(met, triggered, { type: 'reset', slot: 'A' })
    expect(reviews(state)).toEqual({ A: {}, B: { '13': { status: 'triggered', note: '' } } })
    expect(reviews(reduceWorkspace(state, { type: 'travel', cursor: 2 })).A['01']?.status).toBe('met')
  })

  it('forgets a row once it is blank again', () => {
    expect(reviews(play(met, { ...met, status: 'unreviewed' })).A).toEqual({})
  })

  it('keeps a note when the decision is cleared, and caps its length', () => {
    const state = reviews(play(met, typed('x'.repeat(NOTE_LIMIT + 50)), { ...met, status: 'unreviewed' })).A
    expect(state['01']?.note).toHaveLength(NOTE_LIMIT)
    expect(tally(state)).toEqual({ decisions: 0, notes: 1, backed: 0 })
  })
})
