import type { Reason } from '../domain/explain.ts'
import type { LoadError } from '../exports/reviewFile.ts'
import type { Catalog } from './en.ts'

/**
 * Reads a whole catalog out loud: every fixed line, and every sentence that takes values, filled with
 * the same examples in each language. The translation tests compare the results line by line.
 */

type Values = readonly unknown[]
type Examples = (text: Catalog) => readonly Values[]

const REASONS: readonly Reason[] = [
  { kind: 'work-overlap', minutes: 15, days: [0] },
  { kind: 'work-overlap', minutes: 1, days: [4] },
  { kind: 'work-overlap', minutes: 540, days: [0, 1] },
  { kind: 'no-work-day', day: 5 },
  { kind: 'ends-as-work-starts' },
  { kind: 'starts-as-work-ends' },
  { kind: 'outside-work' },
  { kind: 'night-overlap', minutes: 20 },
  { kind: 'night-overlap', minutes: 1 },
  { kind: 'ends-as-night-starts' },
  { kind: 'starts-as-night-ends' },
  { kind: 'outside-night' },
  { kind: 'early-5k' },
  { kind: 'no-early-5k' },
]

const LOAD_ERRORS: readonly LoadError[] = [
  { kind: 'too-large' },
  { kind: 'not-json' },
  { kind: 'not-review' },
  { kind: 'version' },
  { kind: 'no-rule' },
  { kind: 'unknown-rule', id: '15' },
  { kind: 'twice', id: '09' },
  { kind: 'weight', id: '09' },
  { kind: 'status', id: '13' },
  { kind: 'evidence', id: '09', limit: 300 },
  { kind: 'empty' },
]

const LIVE = ['09', '13', '14']
const DAYS = [0, 1, 2, 3, 4, 5, 6].map((day) => [day])
const CLOCKS = [0, 15, 210, 300, 525, 540, 720, 780, 945, 1020, 1185, 1380, 1425, 1440].map((minute) => [minute])
const SLOTS = [['A'], ['B']]
const COUNTS = [[0], [1], [3]]

/** One entry for every sentence that takes values. A missing entry fails the tests. */
const EXAMPLES: Record<string, Examples> = {
  day: () => DAYS,
  dayShort: () => DAYS,
  number: () => [[7], [1440], [10080]],
  time: () => CLOCKS,
  timeShort: () => CLOCKS,
  range: () => [[525, 555], [690, 735], [1005, 1035], [1185, 1215], [1425, 1455], [0, 60]],
  slot: () => [[525, 555, 0], [1425, 1455, 6]],
  duration: () => [[1], [30], [60], [90], [120]],
  minutes: () => [[1], [30]],
  decisions: () => COUNTS,
  notes: () => COUNTS,
  decimal: () => [[0.264], [-0.2], [1]],
  quoted: (text) => [[text.presets.weekday]],
  step: () => [[2, 5]],
  reason: () => REASONS.map((why) => [why]),
  effect: () => [[60, 60], [60, 0], [-40, -40], [-40, 0]],

  'lab.intro': () => [[14]],
  'lab.assumed': () => [[LIVE, 11]],
  'lab.lengthError': () => [[1, 1440]],
  'lab.allCases': () => [[11]],
  'lab.startValue': (text) => [[text.time(525), text.day(0)]],
  'lab.lengthValue': (text) => [[text.minutes(30), text.time(555)], [text.minutes(1), text.time(780)]],
  'lab.noWork': (text) => [[text.day(5)]],
  'lab.insideWork': (text) => [[text.duration(15)], [text.duration(60)]],
  'lab.insideNight': (text) => [[text.duration(20)]],
  'lab.passing': () => [[13, 14]],
  'lab.lamp': (text) => [['09', text.rules['09'].label, text.status.missed, text.lab.outOf('0', 60)]],
  'lab.seeRule': () => [['09']],
  'lab.closest': (text) => [[text.day(0), text.time(510)]],
  'lab.noFit': (text) => [[text.day(0)]],
  'lab.scoreOf': () => [['485', '545']],
  'lab.of': () => [['545']],
  'lab.outOf': () => [['0', 60]],
  'lab.announce': (text) => [
    ['485', '545', [text.lab.announceRule('09', text.reason({ kind: 'work-overlap', minutes: 15, days: [0] }), text.effect(60, 0))]],
  ],
  'lab.announceRule': (text) => [['14', text.reason({ kind: 'early-5k' }), text.effect(-80, -80)]],

  'closer.week.line': (text) => [[text.duration(30)], [text.duration(60)]],
  'closer.cases.title': () => [[11]],
  'closer.cases.line': () => [[60]],
  'tape.worth': () => [[60, 60], [0, 60], [-40, -40], [0, -40]],
  'tape.sum': () => [[525, 40]],
  'week.reading': (text) => [[text.number(6480), text.number(10080)]],
  'week.probe': (text) => [[text.day(0), text.range(525, 555), 485]],
  'week.at': (text) => [[text.time(1020)], [text.time(780)]],
  'week.between': (text) => [[text.time(300), text.time(510)]],
  'week.join': (text) => [
    [[text.week.between(text.time(300), text.time(510)), text.week.between(text.time(1020), text.time(1350))]],
  ],
  'cases.intro': () => [[11]],
  'cases.facts': (text) => [
    [text.day(0), text.slot(525, 555, 0), text.duration(30)],
    [text.day(6), text.slot(1425, 1455, 6), text.duration(30)],
  ],
  'cases.score': () => [[485]],
  'cases.loadName': (text) => [[text.presets.boundary]],
  'cases.loadedName': (text) => [[text.presets.boundary]],

  'compare.linkRule': (text) => [['09', text.rules['09'].label]],
  'compare.showing': () => [[7, 14]],
  'compare.announceShowing': () => [[7, 14]],
  'compare.detailsFor': () => [['09']],
  'compare.category': (text) => [[text.category.Reasoning]],

  'review.name': () => SLOTS,
  'review.legend': (text) => [['01', text.rules['01'].label, text.rules['01'].rule]],
  'review.evidenceFor': () => [['01']],
  'review.evidence': (text) => [[text.rules['01'].evidence]],
  'review.dock': () => [['A', false], ['A', true]],
  'review.announce': () => [['A', '85', false, 2, 14], ['A', '485', true, 14, 14]],
  'review.score': () => [['85', 545, false], ['485', 545, true]],
  'review.range': () => [[-40, 505], [485, 485]],
  'review.open': (text) => [[text.review.range(-40, 505)]],
  'review.count': () => [[2, 14]],
  'review.unchanged': () => SLOTS,
  'review.resetAsk': () => SLOTS,
  'review.replaceAsk': () => SLOTS,
  'review.clears': (text) => [[text.decisions(3), text.notes(1), 'B'], [text.decisions(1), text.notes(0), 'A']],
  'review.resetDo': () => SLOTS,
  'review.replaceDo': () => SLOTS,
  'review.noted': (text) => [['01', text.rules['01'].label]],
  'review.cleared': () => [['01']],
  'review.decided': (text) => [['01', text.rules['01'].label, text.status.met]],

  loadError: () => LOAD_ERRORS.map((error) => [error]),

  'agreement.noneText': (text) => [[text.decisions(3), text.decisions(0)], [text.decisions(1), text.decisions(1)]],
  'agreement.fraction': () => [[10, 13]],
  'agreement.match': () => [[77]],
  'agreement.gap': () => [[70, true], [70, false]],
  'agreement.impact': () => [['−60'], ['+40']],
  'agreement.outcomePass': () => SLOTS,
  'agreement.outcomeFail': () => SLOTS,
  'agreement.kappaLimit': () => [[13], [1]],

  'learned.methodText': () => [[545]],

  'slide.preview': (text) => [[text.lab.scoreOf('485', '545')]],
  'slide.question': (text) => [[text.time(525)], [text.time(780)]],
  'slide.when': (text) => [[text.day(0), text.slot(525, 555, 0)]],
  'slide.ofPoints': () => [[545]],
  'slide.otherDay': (text) => [[text.day(5)]],
  'slide.note': () => [[LIVE, 11]],
  'sheet.total': () => [[545]],

  'report.title': () => SLOTS,
  'report.state': () => [[false, 2, 14], [true, 14, 14]],
  'report.score': () => [[false], [true]],
  'report.scoring': () => [[545]],
  'report.match': () => [[10, 13]],
  'report.evidenceOf': () => SLOTS,
}

export type Line = { key: string; words: string }

function read(value: unknown, key: string, text: Catalog, lines: Line[]): void {
  if (value === null) return
  if (typeof value === 'string') lines.push({ key, words: value })
  else if (typeof value === 'function') {
    // tie only moves spaces around, so it has nothing to say.
    if (key === 'tie') return
    const examples = EXAMPLES[key]
    if (!examples) throw new Error(`No example values for ${key}`)
    examples(text).forEach((values, i) => {
      lines.push({ key: `${key}(${i + 1})`, words: String((value as (...args: Values) => unknown)(...values)) })
    })
  } else if (typeof value === 'object') {
    for (const [name, item] of Object.entries(value)) read(item, key ? `${key}.${name}` : name, text, lines)
  } else throw new Error(`${key} is not text`)
}

export function everyLine(text: Catalog): Line[] {
  const lines: Line[] = []
  read(text, '', text, lines)
  return lines
}
