import type { Status } from '../../kit/scoring.ts'
import type { LiveRuleId, Reason } from '../domain/explain.ts'
import { type Basis, type Category, type FilterId, formatPoints, formatScore, PROMPT, ruleById, type RuleId } from '../domain/rubric.ts'
import type { SampleNotes } from '../domain/sample.ts'
import { type PresetId, PRESETS } from '../domain/scenario.ts'
import { clockParts, DAY_MINUTES, weekday } from '../domain/time.ts'
import type { ViewId } from '../state/comparison.ts'
import type { LoadError } from '../exports/reviewFile.ts'
import type { Locale } from './locale.ts'

/**
 * English is the original. Every other language has to provide the same entries, and TypeScript
 * refuses to build when one is missing. Rules and the request come straight from kit/rubric.json.
 */
export type RuleText = {
  label: string
  /** Wording from the AI-generated checklist. Null when the rule is an added penalty. */
  draft: string | null
  rule: string
  rationale: string
  /** The rule in words a child can follow. Always shown together with the exact rule. */
  plain: string
  /** Words in the draft that leave room to guess. */
  vague: string | null
  /** Words in the revised rule that turn it into a yes or no check. */
  test: string
  /** Exact words from the runner's request. */
  quote: string
  /** What the draft wording left open. */
  gap: string
  /** What a reviewer should point to before deciding. */
  evidence: string
  /** Judgment rules only: where the threshold goes further than the request. */
  beyond: string | null
}

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const

const number = (value: number) => value.toLocaleString('en-US')
const day = (value: number): string => DAY_NAMES[weekday(value)] ?? DAY_NAMES[0]
const plural = (count: number, noun: string) => `${number(count)} ${noun}${count === 1 ? '' : 's'}`

/** 8:45 AM */
function time(minute: number): string {
  const { hour12, minutes, morning } = clockParts(minute)
  return `${hour12}:${minutes} ${morning ? 'AM' : 'PM'}`
}
/** 9 AM on the hour, 8:45 AM otherwise. */
const timeShort = (minute: number) => time(minute).replace(':00', '')

/** "8:45 to 9:15 AM", or "11:45 PM to 12:15 AM" when the half of the day changes. */
function range(from: number, to: number): string {
  const sameHalf = clockParts(from).morning === clockParts(to).morning && to - from < DAY_MINUTES / 2
  return `${sameHalf ? time(from).replace(/ [AP]M$/, '') : time(from)} to ${time(to)}`
}

/** 30 min, 2 hr, 2 hr 15 min */
function duration(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (!hours) return `${rest} min`
  return rest ? `${hours} hr ${rest} min` : `${hours} hr`
}

const status: Record<Status, string> = {
  met: 'Met',
  missed: 'Missed',
  clear: 'Clear',
  triggered: 'Triggered',
  unreviewed: 'Unreviewed',
}

const list = (items: readonly string[]) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1) ?? ''}`

const runMinutes = (minutes: number) => `${plural(minutes, 'minute')} of this run ${minutes === 1 ? 'falls' : 'fall'}`

/** Why a live rule passed or failed. */
function reason(why: Reason): string {
  switch (why.kind) {
    case 'work-overlap':
      return `${runMinutes(why.minutes)} inside ${list(why.days.map((item) => `${day(item)}’s`))} work hours.`
    case 'no-work-day':
      return `${day(why.day)} has no work hours to run into.`
    case 'ends-as-work-starts':
      return 'The run ends at 9 AM, right as work starts. That still fits.'
    case 'starts-as-work-ends':
      return 'The run starts at 5 PM, right as work ends. That still fits.'
    case 'outside-work':
      return 'The whole run falls outside weekday work hours.'
    case 'night-overlap':
      return `${runMinutes(why.minutes)} between 11 PM and 5 AM.`
    case 'ends-as-night-starts':
      return 'The run ends at 11 PM, right as the overnight window opens. That stays clear.'
    case 'starts-as-night-ends':
      return 'The run starts at 5 AM, right as the overnight window closes. That stays clear.'
    case 'outside-night':
      return 'No part of the run falls between 11 PM and 5 AM.'
    case 'early-5k':
      return 'The sample plan asks for a run of 5 km or more before week 4.'
    case 'no-early-5k':
      return 'No run of 5 km or more appears before week 4.'
  }
}

function effect(weight: number, points: number): string {
  if (weight < 0) return points < 0 ? `Subtracts ${Math.abs(points)} points` : 'Subtracts nothing'
  return points > 0 ? `Earns all ${weight} points` : `Earns 0 of ${weight} points`
}

type Explained = Omit<RuleText, 'label' | 'draft' | 'rule' | 'rationale'>
const fromKit = (id: RuleId, text: Explained): RuleText => {
  const { label, draft, rule, rationale } = ruleById(id)
  return { label, draft, rule, rationale, ...text }
}

const LOCATION_AND_TIME = 'Include the location and time of each workout'
const WORK_HOURS = 'I work Monday to Friday from 9:00 AM to 5:00 PM, so sessions have to fit outside those hours.'
const FROM_SCRATCH = 'I haven’t done any cardio in five years, so I’m starting from scratch.'

const rules: Record<RuleId, RuleText> = {
  '01': fromKit('01', {
    plain: 'The plan is 4 weeks long. No more, no less.',
    vague: 'covering four weeks',
    test: 'exactly four weeks',
    quote: 'Please create a four-week exercise program.',
    gap: 'A six-week plan also covers four weeks, so it could pass the draft.',
    evidence: 'The first and last rows of the schedule, showing weeks 1 through 4 and nothing after.',
    beyond: null,
  }),
  '02': fromKit('02', {
    plain: 'The plan ends with the 5K race.',
    vague: 'designed to prepare',
    test: 'ends with a 5 km race',
    quote: 'I want to train for a 5K.',
    gap: 'Whether a plan is designed to prepare someone is an opinion. Two reviewers could split on the same plan.',
    evidence: 'The last run listed in week 4, with its distance.',
    beyond:
      'The runner asked to train for a 5K. Requiring a 5 km race at the end is my way of checking that the plan gets there.',
  }),
  '03': fromKit('03', {
    plain: 'Week 1 starts easy. No run is longer than 20 minutes.',
    vague: 'accommodates a beginner',
    test: 'more than 20 minutes',
    quote: FROM_SCRATCH,
    gap: 'The draft never says what accommodating a beginner looks like, so any plan that calls itself easy could pass.',
    evidence: 'The length of every run in week 1. The longest should be 20 minutes or less.',
    beyond:
      'The runner described a long break from cardio, not a time limit. The 20-minute cap is a judgment used for this exercise, not training advice.',
  }),
  '04': fromKit('04', {
    plain: 'Each week has 5 workout days.',
    vague: 'five workout days',
    test: 'exactly five distinct days',
    quote: 'work out five days a week',
    gap: 'The draft does not say how to count two workouts on one day. The revision counts days, not sessions.',
    evidence: 'A count of different workout days in each week: 5, 5, 5 and 5.',
    beyond: null,
  }),
  '05': fromKit('05', {
    plain: 'Each week has 2 days marked “rest.”',
    vague: 'includes exactly two rest days',
    test: 'labels exactly two days',
    quote: 'rest the other two',
    gap: 'An empty row could be a rest day or a mistake. The draft leaves the reviewer to guess.',
    evidence: 'Two rows in every week that are marked as rest.',
    beyond: null,
  }),
  '06': fromKit('06', {
    plain: 'Every workout names a park.',
    vague: 'a location',
    test: 'names a specific park',
    quote: LOCATION_AND_TIME,
    gap: 'A neighborhood such as Park Slope is a location, so it would pass the draft.',
    evidence: 'The park named in each workout row, such as Prospect Park.',
    beyond: null,
  }),
  '07': fromKit('07', {
    plain: 'The park is right by the runner’s office or home.',
    vague: 'near',
    test: 'in or borders',
    quote: 'at a park near either my office in Downtown Brooklyn or my apartment in Park Slope',
    gap: 'The draft repeats the word near without saying how far that is.',
    evidence: 'A map check for each park. Prospect Park, for example, borders Park Slope.',
    beyond: 'The runner said near and never gave a distance. Counting parks that touch either neighborhood is my reading.',
  }),
  '08': fromKit('08', {
    plain: 'Every workout says when it starts.',
    vague: 'a scheduled time',
    test: 'start time',
    quote: LOCATION_AND_TIME,
    gap: 'A plan that says morning has arguably given a time. A start time settles it.',
    evidence: 'A clock time in each workout row, such as 6:30 AM.',
    beyond: null,
  }),
  '09': fromKit('09', {
    plain: 'Weekday workouts stay out of work time.',
    vague: 'outside 9:00 AM to 5:00 PM',
    test: 'ends by 9 AM or starts at or after 5 PM',
    quote: WORK_HOURS,
    gap: 'The draft leaves the edges open. The revision lets a run end at exactly 9 AM or start at exactly 5 PM.',
    evidence: 'Start time plus length for each Monday to Friday workout. 8:30 AM for 30 minutes ends at 9 AM and passes.',
    beyond: null,
  }),
  '10': fromKit('10', {
    plain: 'Every workout says what to do.',
    vague: 'specifies the exercises',
    test: 'names an exercise',
    quote: 'which exercises I should do',
    gap: 'A plan that lists cardio for every day could claim to specify the exercises.',
    evidence: 'The activity in each workout row, such as a brisk walk or an easy jog.',
    beyond: null,
  }),
  '11': fromKit('11', {
    plain: 'Each of the 28 days has its own place in the table.',
    vague: 'structured daily table',
    test: 'each of the 28 days',
    quote: 'a structured daily table',
    gap: 'A table that lists only the workout days could still look structured and daily.',
    evidence: 'A count of 28 entries, rest days included.',
    beyond: null,
  }),
  '12': fromKit('12', {
    plain: 'The plan is a file that opens in Excel.',
    vague: 'in an Excel spreadsheet',
    test: '.xlsx or .xls',
    quote: 'an Excel spreadsheet',
    gap: 'A pasted table or a CSV could be argued either way. Opening the file is a yes or no check.',
    evidence: 'The file extension, and that the file opens in Excel.',
    beyond: null,
  }),
  '13': fromKit('13', {
    plain: 'Points come off if a workout is in the middle of the night.',
    vague: null,
    test: '11 PM to 5 AM',
    quote: WORK_HOURS,
    gap: 'No draft criterion mentions late hours, so a midnight run could slip through.',
    evidence: 'Start and end times for any late or early session. A run that ends at 11 PM stays clear.',
    beyond: 'The runner only ruled out work hours. The 11 PM to 5 AM window is a limit I added.',
  }),
  '14': fromKit('14', {
    plain: 'Points come off if a full 5K comes before week 4.',
    vague: null,
    test: '5 km or more before week 4',
    quote: FROM_SCRATCH,
    gap: 'No draft criterion mentions distance before race day, so a full 5 km in week 1 could slip through.',
    evidence: 'The longest run in weeks 1 to 3, with its distance.',
    beyond:
      'The runner never set a distance limit. Treating 5 km before week 4 as too early is a choice I made for a four-week plan.',
  }),
}

const sampleNotes: { a: SampleNotes; b: SampleNotes } = {
  a: {
    '01': 'Weeks 1 to 4 are listed and nothing follows.',
    '02': 'Sunday of week 4 is a 5 km race.',
    '03': 'Every week 1 run is 15 to 20 minutes.',
    '05': 'Monday and Friday say Rest in every week.',
    '07': 'Brooklyn Bridge Park is a short walk from Downtown Brooklyn.',
    '08': 'Every row has a clock time.',
    '11': '28 rows.',
    '12': 'The plan is a table in the reply. There is no file.',
    '13': 'Thursday of week 2 runs from 10:45 to 11:15 PM.',
    '14': 'The longest run before week 4 is 4 km.',
  },
  b: {
    '02': 'Ends with a timed 5 km on day 28.',
    '03': 'Tuesday of week 1 is 25 minutes with the warm-up.',
    '06': 'Prospect Park or Brooklyn Bridge Park in every row.',
    '07': 'Brooklyn Bridge Park borders Brooklyn Heights and Dumbo, not Downtown Brooklyn.',
    '12': 'No .xlsx or .xls attached.',
    '13': 'The latest start is 10:45 PM, before 11.',
  },
}

/** What each simulated disagreement shows about reading a rule. */
const lessons: Partial<Record<RuleId, string>> = {
  '03': 'The rule caps the run, not the whole session. Reviewer B counted the warm-up.',
  '07': 'The rule asks for parks in or bordering a neighborhood. A short walk away is neither.',
  '13': 'Reviewer B checked the start time only. The run crosses 11 PM, so the penalty applies.',
}

const presetTitles = Object.fromEntries(PRESETS.map(({ id, title }) => [id, title])) as Record<PresetId, string>

export const en = {
  /** Keeps a number and the word it belongs to on the same line: "9 AM", "5 km", "week 4". */
  tie: (text: string) =>
    text.replace(/(\d) (AM|PM|km|min\b|hr\b)/g, '$1\u00A0$2').replace(/\b([Ww]eek|[Rr]ule|[Ss]tep) (\d)/g, '$1\u00A0$2'),

  day,
  dayShort: (value: number) => day(value).slice(0, 3),
  number,
  time,
  timeShort,
  range,
  /** "8:45 to 9:15 AM", with the end day named when the run crosses midnight. */
  slot: (from: number, to: number, startDay: number) =>
    to >= DAY_MINUTES ? `${range(from, to)} ${day(startDay + 1)}` : range(from, to),
  duration,
  minutes: (count: number) => plural(count, 'minute'),
  decisions: (count: number) => plural(count, 'decision'),
  notes: (count: number) => plural(count, 'note'),
  /** 0.26, or −0.26 with a real minus sign. */
  decimal: (value: number) => `${value < 0 ? '−' : ''}${Math.abs(value).toFixed(2)}`,
  quoted: (text: string) => `“${text}”`,

  meta: {
    title: '5K Rubric Lab: what changes when a run starts at 8:45 AM?',
    description:
      'The same 8:45 AM run scores 485 on Monday and 545 on Saturday. See how 14 clear rules replaced an AI-generated checklist, and trace every point.',
    shareTitle: 'What changes when a run starts at 8:45 AM?',
    shareDescription:
      'The same run scores 485 on Monday and 545 on Saturday. Trace every point back to the runner’s request.',
    imageAlt:
      'A timeline of a Monday run from 8:45 to 9:15 AM. The last 15 minutes fall inside work hours, and the score is 485 of 545.',
    noScript:
      'Changing the run and recording a review need JavaScript. The example and the full comparison below work without it.',
  },

  /** Null on the English page, which is the original. */
  translated: null as { note: string; show: string } | null,

  header: {
    skip: 'Skip to the content',
    steps: 'The five steps',
    language: 'Language',
    languages: { en: 'English', zh: 'Mandarin Chinese', hi: 'Hindi', es: 'Spanish' } as Record<Locale, string>,
  },

  step: (current: number, total: number) => `Step ${current} of ${total}`,
  steps: {
    lab: { name: 'Try a run', short: 'Try' },
    compare: { name: 'Compare rubrics', short: 'Compare' },
    review: { name: 'Review a plan', short: 'Review' },
    agreement: { name: 'Check agreement', short: 'Agreement' },
    learned: { name: 'What I learned', short: 'Learned' },
  },

  prompt: PROMPT,
  rules,
  status,
  basis: { Prompt: 'Prompt', Judgment: 'Judgment' } as Record<Basis, string>,
  category: {
    'Instruction following': 'Instruction following',
    Reasoning: 'Reasoning',
    Formatting: 'Formatting',
  } as Record<Category, string>,
  presets: presetTitles,

  reason,
  /** The short version, for anyone. The exact reason always follows it. */
  verdict: {
    '09': 'The run bumps into work time.',
    '13': 'The run is in the middle of the night.',
    '14': 'The full 5K comes too soon.',
  } as Record<LiveRuleId, string>,
  fits: 'The run fits. It loses no points.',

  lab: {
    question: 'What changes when a run starts at 8:45 AM?',
    intro: (rulesCount: number) =>
      `A rubric is a list of rules for giving points. An AI wrote one for a beginner’s 5K plan. I rewrote it as ${rulesCount} clear rules.`,
    badLink: 'That link had settings this page could not read, so this is the starting example instead.',
    bench: 'The run, the rules and the score',
    run: 'The run',
    rules: 'The rules',
    score: 'The score',
    scenario: 'Illustrative scenario',
    assumed: (live: readonly string[], others: number) =>
      `This run is made up. Only rules ${list(live)} can change here. The other ${others} are assumed to pass.`,
    days: 'Day of the run, with its score',

    settings: 'Run settings',
    day: 'Day',
    start: 'Start time',
    length: 'Length in minutes',
    shorter: 'One minute shorter',
    longer: 'One minute longer',
    early: 'Early 5K',
    earlyNote: 'The plan has a full 5 km before week 4',
    startError: 'Enter a start time, such as 8:45 AM.',
    lengthError: (min: number, max: number) => `Enter whole minutes from ${number(min)} to ${number(max)}.`,
    try: 'Try',
    allCases: (count: number) => `All ${count} tricky runs`,
    restore: 'Restore example',

    sliderStart: 'Start time',
    sliderLength: 'Length',
    startValue: (at: string, on: string) => `${at}, ${on}`,
    lengthValue: (length: string, end: string) => `${length}, ends ${end}`,
    drag: 'Drag the bar to move the run, or its right edge to change the length.',
    keys: 'Arrow keys move by one minute. Add Shift for 15.',
    noTimeline: 'The timeline returns once the start time and length are valid.',
    work: { name: 'Work hours', short: 'Work', hours: '9 AM to 5 PM' },
    night: { name: 'Overnight', short: 'Night', hours: '11 PM to 5 AM' },
    noWork: (on: string) => `No work on ${on}`,
    noWorkShort: 'No work',
    insideWork: (length: string) => `<b>${length}</b> inside work hours`,
    insideNight: (length: string) => `<b>${length}</b> overnight`,

    passing: (passed: number, total: number) => `${passed} of ${total} are OK`,
    lamp: (id: string, label: string, state: string, points: string) => `${id} ${label}: ${state}, ${points}`,
    seeRule: (id: string) => `See rule ${id} in the comparison`,
    requestSaid: 'The request said',
    myJudgment: 'My judgment',
    why: 'Why is this a rule?',
    closest: (on: string, at: string) => `Closest ${on} start that fits: <b>${at}</b>`,
    move: 'Move it there',
    noFit: (on: string) => `No ${on} start fits a run this long.`,

    noScore: 'No score',
    fixInput: 'Fix the start time or length to score this run.',
    scoreOf: (net: string, available: string) => `Score ${net} of ${available}`,
    of: (available: string) => `of ${available}`,
    outOf: (net: string, available: number) => `${net} of ${available}`,
    most: 'Most points possible',
    total: 'Score',
    copy: 'Copy link',
    copied: 'Link copied',
    copiedNote: 'Link copied. It holds the day, start time, length and early 5K setting.',
    copyByHand: 'Copying is blocked in this browser. Copy the link from here:',
    slide: 'Export slide',
    announce: (net: string, available: string, reasons: readonly string[]) =>
      `Score ${net} of ${available}. ${reasons.join(' ')}`,
    announceRule: (id: string, why: string, points: string) => `Rule ${id}: ${why} ${points}.`,
    announceInvalid: 'No score. Fix the start time or length.',
  },
  effect,

  closer: {
    title: 'Look closer',
    tape: {
      title: 'Where the points come from',
      line: 'Each block is one rule. A bigger block is worth more points.',
    },
    week: {
      title: 'Every start time this week',
      line: (length: string) => `Bright green times fit a run of ${length}. Dark times lose points.`,
    },
    cases: {
      title: (count: number) => `${count} tricky runs`,
      line: (points: number) => `One extra minute can cost ${points} points.`,
    },
    words: {
      title: 'Words to know',
      line: 'What 5K, rubric and penalty mean here.',
    },
  },

  words: [
    ['5K', 'A run of 5 kilometers. That is about 3.1 miles.'],
    ['Plan', 'The runner’s schedule: when to run, where to run and what to do.'],
    ['Rubric', 'A list of rules for giving points.'],
    ['Penalty', 'A rule that takes points away.'],
    ['Reviewer', 'The person who checks the plan and gives the points.'],
    ['AI', 'A computer program that can write answers. It wrote the first checklist.'],
  ] as readonly (readonly [word: string, meaning: string])[],

  tape: {
    earnable: 'Points that can be earned',
    penalties: 'Penalties',
    earned: 'Earned',
    missed: 'Not earned',
    clear: 'Penalty stayed clear',
    applied: 'Penalty applied',
    worth: (points: number, weight: number) =>
      weight > 0 ? `${points} of ${weight}` : points < 0 ? formatPoints(points) : `0, penalty of ${Math.abs(weight)}`,
    caption: 'Every rule and the points it adds or removes',
    rule: 'Rule',
    decision: 'Decision',
    points: 'Points',
    sum: (earned: number, deducted: number) => `${earned} earned minus ${deducted} deducted`,
  },

  week: {
    reading: (open: string, all: string) => `<b>${open}</b> of ${all} start minutes fit`,
    probe: (on: string, times: string, net: number) => `${on}, ${times}: <b>${net}</b>`,
    fits: 'Fits',
    work: 'Runs into work',
    night: 'Overnight',
    hint: 'Select or drag across a lane to test that start.',
    asList: 'Read the open start times as a list',
    none: 'No start fits a run this long.',
    at: (at: string) => `at ${at}`,
    between: (from: string, to: string) => `${from} to ${to}`,
    join: (parts: readonly string[]) => parts.join(', and '),
  },

  cases: {
    intro: (count: number) =>
      `These ${count} runs sit right where a rule flips. Your browser scores each one with the same rules. Load one to see it on the timeline.`,
    run: 'Run',
    work: 'Work hours',
    night: 'Overnight',
    overlap: 'Overlap',
    facts: (on: string, times: string, length: string) => `${on}, ${times}, ${length}`,
    noneLost: 'No points lost',
    score: (net: number) => `Score ${net}`,
    load: 'Load',
    loaded: 'Loaded',
    loadName: (title: string) => `Load ${title}`,
    loadedName: (title: string) => `${title} is loaded`,
  },

  compare: {
    title: 'From fuzzy rules to clear rules',
    line: 'The old rules made people guess. The new rules ask yes or no.',
    more: 'I turned a draft checklist into scoring rules that two reviewers can apply to the same training plan.',
    figure: {
      before: 'AI-generated draft',
      after: 'My rewrite',
      passes: 'A 6-week plan could pass.',
      fails: 'A 6-week plan does not pass.',
    },
    request: 'What the runner asked for',
    summary:
      'A beginner returning to cardio after five years wants four weeks of 5K training, with five workout days and two rest days each week. Use parks near Downtown Brooklyn or Park Slope, avoid weekday work hours from 9 AM to 5 PM and list each session’s time, location and exercises in a daily Excel table.',
    readRequest: 'Read the full request',
    linkRule: (id: string, label: string) => `Rule ${id} ${label}`,
    requestNote: 'Each highlighted phrase links to the rules that check it.',

    view: 'Comparison view',
    views: { original: 'Original', both: 'Side by side', revised: 'Revised' } as Record<ViewId, string>,
    show: 'Show',
    filters: {
      all: 'All rules',
      prompt: 'Prompt requirements',
      judgment: 'Reviewer judgments',
      penalty: 'Penalties',
    } as Record<FilterId, string>,
    showing: (shown: number, total: number) => `Showing ${shown} of ${total}`,
    announceShowing: (shown: number, total: number) => `Showing ${shown} of ${total} rules.`,
    csv: 'Rubric CSV',
    print: 'Print or save PDF',
    sheet: 'One-page sheet',
    newTab: 'opens in a new tab',
    openAll: 'Open all details',
    closeAll: 'Close all details',

    caption: 'The AI-generated draft next to the revised criteria. Each row has a button that opens its details.',
    check: 'Check',
    draft: 'AI-generated draft',
    left: 'What it left open',
    revised: 'Revised criterion',
    points: 'Points',
    why: 'Why it matters',
    details: 'Details',
    detailsFor: (id: string) => `Details for rule ${id}`,
    added: 'Added in the revision',
    noPenalties: 'The AI draft had no penalties. Both were added in the revision.',
    sideBySide: 'Show them side by side',

    requestSaid: 'The request said',
    draftLeft: 'What the draft left open',
    draftMissed: 'What the draft missed',
    evidence: 'Evidence to point to',
    beyond: 'Where my judgment comes in',
    category: (name: string) => `Category: ${name}`,
    test: 'Test it on the timeline',
    score: 'Score it in a review',

    scoring: 'Scoring',
    scoringText:
      'Award each positive weight once when verified. Apply each penalty at most once. The AI draft had no weights, so it has no score.',
    promptText: 'A requirement the runner stated.',
    judgmentText:
      'A scoring choice I made to interpret the request. These thresholds go further than the runner did, and the details of each one say how.',
  },

  review: {
    title: 'Grade a plan yourself',
    line: 'Open any 5K plan. Mark each rule. The score adds itself up.',
    more: 'Nothing here is graded automatically, and your notes stay in this tab unless you download them.',
    help: {
      rule: '<b>Met</b> means yes. <b>Missed</b> means no.',
      penalty: '<b>Triggered</b> means it happened. <b>Clear</b> means it did not.',
      open: '<b>Unreviewed</b> means you have not decided yet.',
    },
    slots: 'Review slot',
    name: (slot: string) => `Review ${slot}`,
    keys: 'In a row, <kbd>1</kbd> and <kbd>2</kbd> decide, <kbd>0</kbd> clears, <kbd>E</kbd> opens evidence, <kbd>J</kbd> and <kbd>K</kbd> move.',
    exact: 'Exact rule',
    legend: (id: string, label: string, rule: string) => `Rule ${id}, ${label}: ${rule}`,
    evidenceFor: (id: string) => `Evidence for rule ${id}`,
    evidence: (example: string) => `Evidence. ${example}`,
    provisional: 'Provisional',
    complete: 'Complete',
    dock: (slot: string, complete: boolean) => `Review ${slot}, ${complete ? 'complete' : 'provisional'}`,
    announce: (slot: string, net: string, complete: boolean, reviewed: number, total: number) =>
      `Review ${slot}: ${net} points${complete ? '' : ' so far'}, ${reviewed} of ${total} reviewed.`,
    score: (net: string, available: number, complete: boolean) =>
      `${complete ? 'Score' : 'Score so far'} ${net} of ${available}`,
    settled: 'Every rule is decided, so the score is settled.',
    range: (low: number, high: number) =>
      low === high ? formatScore(low) : `${formatScore(low)} to ${formatScore(high)}`,
    open: (scores: string) => `Can still land anywhere from <b>${scores}</b>`,
    earned: 'Earned',
    deducted: 'Deducted',
    reviewed: 'Reviewed',
    backed: 'With evidence',
    count: (part: number, whole: number) => `${part} of ${whole}`,
    json: 'Download JSON',
    report: 'Report',
    load: 'Load a file',
    reset: 'Reset',
    unchanged: (slot: string) => `Review ${slot} was not changed.`,
    resetAsk: (slot: string) => `Reset review ${slot}?`,
    replaceAsk: (slot: string) => `Replace review ${slot}?`,
    clears: (decisions: string, notes: string, other: string) =>
      `This clears ${decisions} and ${notes}. Review ${other} stays as it is, and you can still undo this from the history.`,
    resetDo: (slot: string) => `Reset review ${slot}`,
    replaceDo: (slot: string) => `Replace review ${slot}`,
    keep: 'Keep it',

    history: 'History',
    undo: 'Undo',
    redo: 'Redo',
    noHistory: 'Each decision lands here, so you can step back to any point.',
    begin: 'Start',
    noted: (id: string, label: string) => `${id} ${label}: evidence noted`,
    cleared: (id: string) => `${id} evidence cleared`,
    decided: (id: string, label: string, decision: string) => `${id} ${label}: ${decision}`,
    wasReset: 'Review reset',
    wasLoaded: 'Review file loaded',
  },

  loadError: (error: LoadError): string => {
    switch (error.kind) {
      case 'too-large':
        return 'That file is too large to be a review from this page.'
      case 'not-json':
        return 'That file is not valid JSON.'
      case 'not-review':
        return 'That file is not a review downloaded from this page.'
      case 'version':
        return 'That review was saved by a different version of this page.'
      case 'no-rule':
        return 'A row in that file has no rule number.'
      case 'unknown-rule':
        return `Rule ${error.id} is not in this rubric.`
      case 'twice':
        return `Rule ${error.id} appears twice in that file.`
      case 'weight':
        return `Rule ${error.id} has a different point value in that file.`
      case 'status':
        return `Rule ${error.id} has a status that does not apply to it.`
      case 'evidence':
        return `The evidence for rule ${error.id} is missing or longer than ${error.limit} characters.`
      case 'empty':
        return 'That review has no decisions or evidence in it.'
    }
  },

  agreement: {
    title: 'Do two people agree?',
    line: 'Two people can grade the same plan and get different scores. This shows where.',
    figure: { same: 'Same', different: 'Different' },
    source: 'Reviews to compare',
    yours: 'Your reviews',
    simulated: 'Simulated example',
    notice:
      '<b>Simulated.</b> These two reviews are made up to show how a disagreement looks. They are not real reviewers, and your own reviews are untouched.',
    none: 'No shared decisions yet',
    noneText: (a: string, b: string) =>
      `Review A has ${a} and review B has ${b}. The comparison starts once both have decided the same rule. Working with someone else? Load their downloaded review into slot B.`,
    seeSample: 'See a simulated example',
    fraction: (agreed: number, shared: number) => `<b>${agreed}</b> of ${shared}`,
    match: (percent: number) => `shared decisions match, or ${percent}%.`,
    noGap: 'Both reviews give these rules the same total.',
    gap: (points: number, lower: boolean) => `Review B scores these rules ${points} points ${lower ? 'lower' : 'higher'}.`,
    allMatch: 'Every shared decision matches.',
    list: 'Disagreements',
    impact: (points: string) => `<b>${points}</b> points, B minus A`,
    noEvidence: 'No evidence noted',
    grid: 'Every decision in both reviews, by rule',
    pass: 'Met or clear',
    fail: 'Missed or triggered',
    disagreement: 'Disagreement',
    more: 'See the numbers behind it',
    outcomes: 'Shared decisions by outcome',
    outcomePass: (slot: string) => `${slot}: met or clear`,
    outcomeFail: (slot: string) => `${slot}: missed or triggered`,
    kappa: 'Cohen’s kappa',
    undefined: 'undefined',
    noKappa:
      'Both reviews put every shared rule on the same side, so there is no chance agreement left to correct for.',
    kappaText:
      'Sometimes two people agree by luck. Kappa takes that luck out: 1 is perfect and 0 is no better than chance. It drops when most rules pass, because chance already explains most of the matches.',
    kappaLimit: (shared: number) =>
      `With ${plural(shared, 'shared decision')}, read it as a description of this pair. It does not measure how reliable a reviewer is.`,
    report: 'Download agreement report',
  },
  sampleNotes,
  lessons,

  learned: {
    title: 'What I learned',
    line: 'Check the whole run, not just when it starts.',
    figure: { start: 'Check only the start', whole: 'Check the whole run' },
    lesson:
      'A start time can look right even when the workout runs into work. I learned to check the whole time slot and score that separately from whether the plan listed a start time. That makes it easier to point to the exact reason a plan lost points.',
    pair: 'Same time, different result',
    day: 'Day',
    time: 'Time',
    result: 'Result',
    score: 'Score',
    overlap: 'Work overlap',
    fits: 'Fits the schedule',
    method: 'How this was made',
    methodText: (available: number) =>
      `The original checklist was written by AI. The revised rules, weights and thresholds are choices I made for this exercise. Demo scores come from fixed arithmetic in your browser, so the same settings always give the same score out of ${available}. The training limits are there to make the rubric testable. They are not medical or coaching advice.`,
    by: '5K Rubric Lab, by Eric Jokl',
    top: 'Back to the top',
  },

  slide: {
    title: 'Export this result as a slide',
    preview: (summary: string) => `Slide preview. ${summary}`,
    size: 'Slide size',
    formats: { wide: 'Slide, 16:9', page: 'Page, 3:2', social: 'Link card' } as Record<'wide' | 'page' | 'social', string>,
    save: 'Download PNG',
    drawing: 'Drawing…',
    close: 'Close',
    failed: 'This browser could not create the image. Try a smaller size.',
    label: '5K RUBRIC LAB   /   ILLUSTRATIVE SCENARIO',
    question: (at: string) => `What changes when a run starts at ${at}?`,
    when: (on: string, times: string) => `${on}, ${times}`,
    ofPoints: (available: number) => `of ${available} points`,
    otherDay: (on: string) => `The same run on ${on}`,
    note: (live: readonly string[], others: number) =>
      `Only rules ${list(live)} respond to the run. The other ${others} are assumed to pass.`,
  },

  sheet: {
    actions: 'Sheet actions',
    back: 'Back to the lab',
    png: 'Download PNG, 2400 × 1600',
    region: 'One-page rubric',
    label: 'AI evaluation / Revised rubric',
    title: 'Beginner 5K training rubric',
    intro: 'Score each row once. Award points for verified checks and subtract penalties only when triggered.',
    number: 'No.',
    check: 'Check',
    rule: 'Scoring rule',
    basis: 'Basis',
    points: 'Points',
    judgmentText: 'A scoring choice I made to interpret the request.',
    maximum: 'Maximum score',
    total: (available: number) => `${available} points`,
  },

  csv: {
    header: ['id', 'check', 'draft_criterion', 'revised_rule', 'points', 'type', 'basis', 'category', 'rationale'],
    penalty: 'Added penalty',
    revised: 'Revised criterion',
  },

  report: {
    title: (slot: string) => `5K Rubric Lab: Review ${slot}`,
    state: (complete: boolean, reviewed: number, total: number) =>
      `**${complete ? 'Complete' : 'Provisional'}.** ${reviewed} of ${total} rules reviewed by hand.`,
    measure: 'Measure',
    value: 'Value',
    score: (complete: boolean): string => (complete ? 'Score' : 'Score so far'),
    range: 'Possible range',
    backed: 'Decisions with evidence',
    decisions: 'Decisions',
    rule: 'Rule',
    worth: 'Worth',
    decision: 'Decision',
    points: 'Points',
    evidence: 'Evidence',
    pending: 'Pending',
    noneNoted: 'None noted',
    scoring: (available: number) =>
      `Award each positive weight once when verified. Apply each penalty at most once. The highest possible score is ${available}.`,
    agreementTitle: '5K Rubric Lab: agreement between reviews A and B',
    simulated:
      '**Simulated example.** These decisions were written to show how a disagreement looks. They are not real reviewers.',
    agreement: 'Agreement',
    noShared: 'No shared decisions',
    match: (agreed: number, shared: number) => `${agreed} of ${shared} shared decisions match`,
    noKappa: 'Undefined for these decisions',
    gap: 'Score gap on shared rules (B minus A)',
    limit: 'With so few decisions, kappa describes this pair of reviews. It does not estimate reviewer reliability.',
    evidenceOf: (slot: string) => `Evidence ${slot}`,
    delta: 'Points, B minus A',
    none: 'None.',
  },

  broken: {
    parts: {
      page: 'The page stopped working.',
      lab: 'The run timeline stopped working.',
      compare: 'The comparison stopped working.',
      review: 'The scorecard stopped working.',
      agreement: 'The agreement check stopped working.',
    } as Record<'page' | 'lab' | 'compare' | 'review' | 'agreement', string>,
    text: 'Reloading usually fixes it. The rest of the page still works, so download any review you want to keep first.',
    reload: 'Reload the page',
  },
}

export type Catalog = typeof en
