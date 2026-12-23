import type { Reviews } from '../state/reviews.ts'

/**
 * Two invented reviews of an invented plan. They exist to show what a disagreement
 * looks like, are labeled as simulated wherever they appear, and never touch real edits.
 */
export const SIMULATED: Reviews = {
  A: {
    '01': { status: 'met', note: 'Weeks 1 to 4 are listed and nothing follows.' },
    '02': { status: 'met', note: 'Sunday of week 4 is a 5 km race.' },
    '03': { status: 'met', note: 'Every week 1 run is 15 to 20 minutes.' },
    '04': { status: 'met', note: '' },
    '05': { status: 'met', note: 'Monday and Friday say Rest in every week.' },
    '06': { status: 'met', note: '' },
    '07': { status: 'met', note: 'Brooklyn Bridge Park is a short walk from Downtown Brooklyn.' },
    '08': { status: 'met', note: 'Every row has a clock time.' },
    '09': { status: 'met', note: '' },
    '10': { status: 'met', note: '' },
    '11': { status: 'met', note: '28 rows.' },
    '12': { status: 'missed', note: 'The plan is a table in the reply. There is no file.' },
    '13': { status: 'triggered', note: 'Thursday of week 2 runs from 10:45 to 11:15\u00a0PM.' },
    '14': { status: 'clear', note: 'The longest run before week 4 is 4 km.' },
  },
  B: {
    '01': { status: 'met', note: '' },
    '02': { status: 'met', note: 'Ends with a timed 5 km on day 28.' },
    '03': { status: 'missed', note: 'Tuesday of week 1 is 25 minutes with the warm-up.' },
    '04': { status: 'met', note: '' },
    '06': { status: 'met', note: 'Prospect Park or Brooklyn Bridge Park in every row.' },
    '07': { status: 'missed', note: 'Brooklyn Bridge Park borders Brooklyn Heights and Dumbo, not Downtown Brooklyn.' },
    '08': { status: 'met', note: '' },
    '09': { status: 'met', note: '' },
    '10': { status: 'met', note: '' },
    '11': { status: 'met', note: '' },
    '12': { status: 'missed', note: 'No .xlsx or .xls attached.' },
    '13': { status: 'clear', note: 'The latest start is 10:45\u00a0PM, before 11.' },
    '14': { status: 'clear', note: '' },
  },
}

/** What each simulated disagreement shows about reading a rule. */
export const LESSONS: Readonly<Record<string, string>> = {
  '03': 'The rule caps the run, not the whole session. Reviewer B counted the warm-up.',
  '07': 'The rule asks for parks in or bordering a neighborhood. A short walk away is neither.',
  '13': 'Reviewer B checked the start time only. The run crosses 11\u00a0PM, so the penalty applies.',
}
