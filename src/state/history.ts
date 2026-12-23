/** One reversible step. `action` is null only for the starting state. */
export type Step<S, A> = { key: number; state: S; action: A | null }

/** Snapshots plus a cursor. Moving the cursor never discards anything; a new change drops the redo tail. */
export type History<S, A> = { steps: readonly Step<S, A>[]; cursor: number }

const LIMIT = 200

export const begin = <S, A>(state: S): History<S, A> => ({ steps: [{ key: 0, state, action: null }], cursor: 0 })

export function current<S, A>({ steps, cursor }: History<S, A>): Step<S, A> {
  const step = steps[cursor]
  if (!step) throw new Error('History cursor is out of range.')
  return step
}

/**
 * Records a change. With `merge`, the newest step is replaced when it belongs
 * to the same edit, so typing a sentence undoes as one step, not one per key.
 */
export function record<S, A>(
  history: History<S, A>,
  state: S,
  action: A,
  merge?: (previous: A) => boolean,
): History<S, A> {
  const kept = history.steps.slice(0, history.cursor + 1)
  const last = current(history)
  const isNewest = history.cursor === history.steps.length - 1
  if (merge && isNewest && last.action !== null && merge(last.action)) {
    const steps = [...kept.slice(0, -1), { key: last.key, state, action }]
    return { steps, cursor: steps.length - 1 }
  }
  const steps = [...kept, { key: last.key + 1, state, action }].slice(-LIMIT)
  return { steps, cursor: steps.length - 1 }
}

export const travel = <S, A>(history: History<S, A>, cursor: number): History<S, A> =>
  cursor < 0 || cursor >= history.steps.length ? history : { ...history, cursor }

export const canUndo = <S, A>({ cursor }: History<S, A>) => cursor > 0
export const canRedo = <S, A>({ steps, cursor }: History<S, A>) => cursor < steps.length - 1
