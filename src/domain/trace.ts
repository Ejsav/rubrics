import { PROMPT, RULES } from './rubric.ts'

export type Trace = {
  /** Exact words from the runner's request. trace.test.ts rejects anything else. */
  quote: string
  /** The part of the revised rule that turns it into a yes or no check. */
  test: string
  /** What the draft wording left open. */
  gap: string
  /** What a reviewer should point to before deciding. */
  evidence: string
  /** Judgment rules only: where the threshold goes further than the request. */
  beyond?: string
}

const LOCATION_AND_TIME = 'Include the location and time of each workout'
const WORK_HOURS = 'I work Monday to Friday from 9:00 AM to 5:00 PM, so sessions have to fit outside those hours.'
const FROM_SCRATCH = 'I haven’t done any cardio in five years, so I’m starting from scratch.'

const TRACES: Record<string, Trace> = {
  '01': {
    quote: 'Please create a four-week exercise program.',
    test: 'exactly four weeks',
    gap: 'A six-week plan also covers four weeks, so it could pass the draft.',
    evidence: 'The first and last rows of the schedule, showing weeks 1 through 4 and nothing after.',
  },
  '02': {
    quote: 'I want to train for a 5K.',
    test: 'ends with a 5 km race',
    gap: 'Whether a plan is designed to prepare someone is an opinion. Two reviewers could split on the same plan.',
    evidence: 'The last run listed in week 4, with its distance.',
    beyond: 'The runner asked to train for a 5K. Requiring a 5 km race at the end is my way of checking that the plan gets there.',
  },
  '03': {
    quote: FROM_SCRATCH,
    test: 'more than 20 minutes',
    gap: 'The draft never says what accommodating a beginner looks like, so any plan that calls itself easy could pass.',
    evidence: 'The length of every run in week 1. The longest should be 20 minutes or less.',
    beyond: 'The runner described a long break from cardio, not a time limit. The 20-minute cap is a judgment used for this exercise, not training advice.',
  },
  '04': {
    quote: 'work out five days a week',
    test: 'exactly five distinct days',
    gap: 'The draft does not say how to count two workouts on one day. The revision counts days, not sessions.',
    evidence: 'A count of different workout days in each week: 5, 5, 5 and 5.',
  },
  '05': {
    quote: 'rest the other two',
    test: 'labels exactly two days',
    gap: 'An empty row could be a rest day or a mistake. The draft leaves the reviewer to guess.',
    evidence: 'Two rows in every week that are marked as rest.',
  },
  '06': {
    quote: LOCATION_AND_TIME,
    test: 'names a specific park',
    gap: 'A neighborhood such as Park Slope is a location, so it would pass the draft.',
    evidence: 'The park named in each workout row, such as Prospect Park.',
  },
  '07': {
    quote: 'at a park near either my office in Downtown Brooklyn or my apartment in Park Slope',
    test: 'in or borders',
    gap: 'The draft repeats the word near without saying how far that is.',
    evidence: 'A map check for each park. Prospect Park, for example, borders Park Slope.',
    beyond: 'The runner said near and never gave a distance. Counting parks that touch either neighborhood is my reading.',
  },
  '08': {
    quote: LOCATION_AND_TIME,
    test: 'start time',
    gap: 'A plan that says morning has arguably given a time. A start time settles it.',
    evidence: 'A clock time in each workout row, such as 6:30 AM.',
  },
  '09': {
    quote: WORK_HOURS,
    test: 'ends by 9 AM or starts at or after 5 PM',
    gap: 'The draft leaves the edges open. The revision lets a run end at exactly 9 AM or start at exactly 5 PM.',
    evidence: 'Start time plus length for each Monday to Friday workout. 8:30 AM for 30 minutes ends at 9 AM and passes.',
  },
  '10': {
    quote: 'which exercises I should do',
    test: 'names an exercise',
    gap: 'A plan that lists cardio for every day could claim to specify the exercises.',
    evidence: 'The activity in each workout row, such as a brisk walk or an easy jog.',
  },
  '11': {
    quote: 'a structured daily table',
    test: 'each of the 28 days',
    gap: 'A table that lists only the workout days could still look structured and daily.',
    evidence: 'A count of 28 entries, rest days included.',
  },
  '12': {
    quote: 'an Excel spreadsheet',
    test: '.xlsx or .xls',
    gap: 'A pasted table or a CSV could be argued either way. Opening the file is a yes or no check.',
    evidence: 'The file extension, and that the file opens in Excel.',
  },
  '13': {
    quote: WORK_HOURS,
    test: '11 PM to 5 AM',
    gap: 'No draft criterion mentions late hours, so a midnight run could slip through.',
    evidence: 'Start and end times for any late or early session. A run that ends at 11 PM stays clear.',
    beyond: 'The runner only ruled out work hours. The 11 PM to 5 AM window is a limit I added.',
  },
  '14': {
    quote: FROM_SCRATCH,
    test: '5 km or more before week 4',
    gap: 'No draft criterion mentions distance before race day, so a full 5 km in week 1 could slip through.',
    evidence: 'The longest run in weeks 1 to 3, with its distance.',
    beyond: 'The runner never set a distance limit. Treating 5 km before week 4 as too early is a choice I made for a four-week plan.',
  },
}

export function traceFor(id: string): Trace {
  const trace = TRACES[id]
  if (!trace) throw new Error(`Rule ${id} has no trace.`)
  return trace
}

export type PromptPart = { text: string; rules: readonly string[] }

/** Cuts the request into plain text and the phrases that rules point back to, in reading order. */
export function tracePrompt(): PromptPart[] {
  const rulesByQuote = new Map<string, string[]>()
  for (const { id } of RULES) {
    const { quote } = traceFor(id)
    rulesByQuote.set(quote, [...(rulesByQuote.get(quote) ?? []), id])
  }
  const phrases = [...rulesByQuote]
    .map(([text, rules]) => ({ text, rules, at: PROMPT.indexOf(text) }))
    .sort((a, b) => a.at - b.at)

  const parts: PromptPart[] = []
  let cursor = 0
  for (const { text, rules, at } of phrases) {
    if (at < cursor) throw new Error(`"${text}" is missing from the request or overlaps another quote.`)
    if (at > cursor) parts.push({ text: PROMPT.slice(cursor, at), rules: [] })
    parts.push({ text, rules })
    cursor = at + text.length
  }
  if (cursor < PROMPT.length) parts.push({ text: PROMPT.slice(cursor), rules: [] })
  return parts
}

/** Splits text around the first match of a phrase, for highlighting. */
export function splitAround(text: string, phrase: string): [before: string, match: string, after: string] {
  const at = text.indexOf(phrase)
  return at < 0 ? [text, '', ''] : [text.slice(0, at), phrase, text.slice(at + phrase.length)]
}
