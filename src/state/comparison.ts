import { type Criterion, type FilterId, FILTERS, ruleById, type RuleId, RULES } from '../domain/rubric.ts'

export const VIEWS = ['original', 'both', 'revised'] as const
export type ViewId = (typeof VIEWS)[number]

export type Comparison = {
  view: ViewId
  filter: FilterId
  /** Ids of the rows whose details are showing. */
  open: readonly RuleId[]
  /** The row a link asked for. A new object every time, so asking twice still scrolls. */
  target: { id: RuleId } | null
}

export type ComparisonAction =
  | { type: 'view'; view: ViewId }
  | { type: 'filter'; filter: FilterId }
  | { type: 'toggle'; id: RuleId }
  | { type: 'open'; ids: readonly RuleId[] }
  | { type: 'reveal'; id: RuleId }

export const START_COMPARISON: Comparison = { view: 'both', filter: 'all', open: [], target: null }

const matches = (filter: FilterId, rule: Criterion) => FILTERS.some((item) => item.id === filter && item.test(rule))

/** Views and filters only hide rows. They never touch a weight, a count or an open row. */
export const isShown = ({ view, filter }: Pick<Comparison, 'view' | 'filter'>, rule: Criterion) =>
  matches(filter, rule) && (view !== 'original' || rule.draft !== null)

export function reduceComparison(state: Comparison, action: ComparisonAction): Comparison {
  switch (action.type) {
    case 'view':
      return { ...state, view: action.view }
    case 'filter':
      return { ...state, filter: action.filter }
    case 'open':
      return { ...state, open: action.ids }
    case 'toggle':
      return {
        ...state,
        open: state.open.includes(action.id) ? state.open.filter((id) => id !== action.id) : [...state.open, action.id],
      }
    case 'reveal': {
      // Drop only what is in the way of the row being asked for.
      const rule = ruleById(action.id)
      return {
        view: state.view === 'original' && rule.draft === null ? 'both' : state.view,
        filter: matches(state.filter, rule) ? state.filter : 'all',
        open: state.open.includes(rule.id) ? state.open : [...state.open, rule.id],
        target: { id: rule.id },
      }
    }
  }
}

/** Reads "#rule-09". Anything else, including rules that do not exist, is null. */
export function ruleFromHash(hash: string): RuleId | null {
  const id = /^#rule-(\d{2})$/.exec(hash)?.[1]
  return RULES.find((rule) => rule.id === id)?.id ?? null
}
