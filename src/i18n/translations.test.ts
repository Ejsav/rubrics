import { describe, expect, it } from 'vitest'
import { RULE_IDS } from '../domain/rubric.ts'
import { tracePrompt } from '../domain/trace.ts'
import { forFile, forScreen, loadCatalog } from './catalogs.ts'
import { type Catalog, en } from './en.ts'
import { es } from './es.ts'
import { everyLine } from './everyLine.ts'
import { hi } from './hi.ts'
import { type Locale, LOCALES } from './locale.ts'
import { zh } from './zh.ts'

/** Ordinary spaces only, so a no-break space never hides a difference. */
const plain = (text: string) => text.replace(/\s/g, ' ')
const linesOf = (text: Catalog) => new Map(everyLine(text).map(({ key, words }) => [key, plain(words)]))

const ENGLISH = linesOf(en)
const TRANSLATIONS: { locale: Exclude<Locale, 'en'>; text: Catalog; lines: Map<string, string> }[] = [
  { locale: 'zh', text: zh, lines: linesOf(zh) },
  { locale: 'hi', text: hi, lines: linesOf(hi) },
  { locale: 'es', text: es, lines: linesOf(es) },
]

/** Lines whose translation breaks a rule, written as "key: words" so a failure shows what to fix. */
const offenders = (lines: Map<string, string>, isWrong: (words: string, key: string) => boolean) =>
  [...lines].filter(([key, words]) => isWrong(words, key)).map(([key, words]) => `${key}: ${words}`)

/* Reading figures: every clock time becomes a minute of the day, every other number a plain value. */

const minuteOf = (hour: number, minutes: string | undefined) => (hour % 24) * 60 + Number(minutes ?? 0)
const twelve = (hour: string, half: string) => (Number(hour) % 12) + (half.toLowerCase().startsWith('p') ? 12 : 0)
/** The hour a Hindi or Chinese part of the day means. Midnight counts as night in both. */
const partHour = (part: string, hour: string) => {
  const value = Number(hour)
  if (part === 'दोपहर') return value === 12 ? 12 : value + 12
  if (part === 'रात') return value === 12 ? 0 : value < 5 ? value : value + 12
  return ['下午', '晚上', 'शाम'].includes(part) ? value + 12 : value
}

type Reader = { clocks: RegExp; read: (match: readonly (string | undefined)[]) => number[]; words: readonly [RegExp, string][] }

/** hour, minutes, hour, minutes, half of the day */
const readHalves: Reader['read'] = ([, first = '', firstMinutes, second, secondMinutes, half = '']) => [
  minuteOf(twelve(first, half), firstMinutes),
  ...(second ? [minuteOf(twelve(second, half), secondMinutes)] : []),
]
/** part of the day, hour, minutes, hour, minutes */
const readParts: Reader['read'] = ([, part = '', first = '', firstMinutes, second, secondMinutes]) => [
  minuteOf(partHour(part, first), firstMinutes),
  ...(second ? [minuteOf(partHour(part, second), secondMinutes)] : []),
]

const READERS: Record<Locale, Reader> = {
  en: {
    clocks: /\b(\d{1,2})(?::(\d\d))?(?: to (\d{1,2})(?::(\d\d))?)? (AM|PM)\b/g,
    read: readHalves,
    words: [[/\bthree\b/gi, '3'], [/\bfour\b/gi, '4'], [/\bfive\b/gi, '5'], [/\bsix\b/gi, '6']],
  },
  zh: {
    clocks: /(凌晨|早上|上午|中午|下午|晚上)(\d{1,2})(?::(\d\d)|点)(?:跑?到(\d{1,2})(?::(\d\d)|点))?/g,
    read: readParts,
    words: [
      [/(?:星期|周)[一二三四五六日](?![周天])/g, ''],
      [/三/g, '3'],
      [/四/g, '4'],
      [/五/g, '5'],
      [/六/g, '6'],
    ],
  },
  hi: {
    clocks: /(रात|सुबह|दोपहर|शाम) (\d{1,2})(?::(\d\d))?(?: से (\d{1,2})(?::(\d\d))?)?/g,
    read: readParts,
    words: [
      [/पहले(?= हफ़्ते(?! से पहले तक)| से (?:तीसरे|चौथे))/g, '1'],
      [/दूसरे(?= हफ़्ते)/g, '2'],
      [/तीसरे|तीन/g, '3'],
      [/चौथे|चार/g, '4'],
      [/पाँच/g, '5'],
      [/छह/g, '6'],
    ],
  },
  es: {
    clocks: /\b(\d{1,2})(?::(\d\d))?(?: a (\d{1,2})(?::(\d\d))?)? ([ap])\. m\./g,
    read: readHalves,
    words: [[/\btres\b/gi, '3'], [/\bcuatro\b/gi, '4'], [/\bcinco\b/gi, '5'], [/\bseis\b/gi, '6']],
  },
}

function figures(words: string, locale: Locale): string[] {
  const { clocks, read, words: numberWords } = READERS[locale]
  const found: string[] = []
  let rest = words.replace(clocks, (...match) => {
    found.push(...read(match.slice(0, 6) as string[]).map((minute) => `clock ${minute}`))
    return ' '
  })
  for (const [word, digit] of numberWords) rest = rest.replace(word, ` ${digit} `)
  // 1,440 in English, Chinese and Hindi. 1440 or 10 080 in Spanish, which also writes 0.26 as 0,26.
  rest = locale === 'es' ? rest.replace(/(\d) (\d{3})(?!\d)/g, '$1$2').replace(/(\d),(\d)/g, '$1.$2') : rest.replace(/(\d),(\d{3})/g, '$1$2')
  found.push(...(rest.match(/−?\d+(?:\.\d+)?/g) ?? []))
  return found.sort()
}

describe('reading figures', () => {
  it('reads the same time in every language', () => {
    const night = { en: '11:45 PM to 12:15 AM', zh: '晚上11:45到凌晨0:15', hi: 'रात 11:45 से 12:15', es: '11:45 p. m. a 12:15 a. m.' }
    for (const locale of LOCALES) expect([locale, figures(night[locale], locale)]).toEqual([locale, ['clock 1425', 'clock 15']])
  })

  it('reads number words and grouped digits', () => {
    expect(figures('Four weeks, 10,080 minutes', 'en')).toEqual(['10080', '4'])
    expect(figures('四周，10,080 分钟，星期四', 'zh')).toEqual(['10080', '4'])
    expect(figures('चार हफ़्ते, 10,080 मिनट', 'hi')).toEqual(['10080', '4'])
    expect(figures('Cuatro semanas, 10 080 minutos', 'es')).toEqual(['10080', '4'])
  })
})

/** The supplied English name says "Early run". The translations name the early 5K it stands for. */
const NAMES_THE_5K = 'presets.combined'
const TWO: Record<Locale, RegExp> = { en: /\btwo\b/i, zh: /两|二|2/, hi: /दो|2/, es: /\bdos\b|2/i }

/** Names that stay the same in every language, and words that are the same everywhere. */
const SAME_EVERYWHERE = /5K Rubric Lab|5K RUBRIC LAB|Eric Jokl|JavaScript|Park Slope|Dumbo|Shift|Excel|\.xlsx?|\bAI\b|\b5K\b|CSV|JSON|PDF|PNG|kappa|<\/?\w+>/g
const ENGLISH_WORDS = /\b(?:the|and|of|with|this|that|is|are|your|you|run|week|score|rule|rules|points|review|start|time|from|for|not|work|day)\b/i

describe.each(TRANSLATIONS)('$locale', ({ locale, text, lines }) => {
  const pairs = [...ENGLISH].map(([key, original]) => ({ key, original, words: lines.get(key) ?? '' }))

  it('says something for every English line', () => {
    const extra = ['translated.note', 'translated.show']
    expect([...lines.keys()].filter((key) => !extra.includes(key))).toEqual([...ENGLISH.keys()])
    expect(offenders(lines, (words) => words.trim() === '')).toEqual([])
  })

  it('keeps every number and clock time', () => {
    const differing = pairs
      .filter(({ key }) => key !== NAMES_THE_5K)
      .map(({ key, original, words }) => ({ key, english: figures(original, 'en'), here: figures(words, locale), words }))
      .filter(({ english, here }) => english.join() !== here.join())
    expect(differing).toEqual([])
    expect(pairs.filter(({ original, words }) => TWO.en.test(original) && !TWO[locale].test(words))).toEqual([])
  })

  it('emphasizes the same number of words and names the same keys', () => {
    const tags = (words: string) => (words.match(/<\/?\w+>/g) ?? []).sort().join('')
    const keys = (words: string) => (words.match(/<kbd>.<\/kbd>/g) ?? []).sort().join('')
    expect(pairs.filter(({ original, words }) => tags(original) !== tags(words) || keys(original) !== keys(words))).toEqual([])
  })

  it('leaves no English behind', () => {
    const left = (words: string) => words.replace(SAME_EVERYWHERE, '').replace(/\b[ABJKE]\b|\bkm\b/g, '')
    expect(offenders(lines, (words) => (locale === 'es' ? ENGLISH_WORDS : /[a-z]{2,}/i).test(left(words)))).toEqual([])
  })

  it('quotes the request, the draft and the rule exactly', () => {
    for (const id of RULE_IDS) {
      const { label, draft, rule, vague, test, quote } = text.rules[id]
      expect([id, text.prompt.includes(quote), rule.includes(test), (draft ?? '').includes(vague ?? '')]).toEqual([id, true, true, true])
      expect([id, draft === null, vague === null]).toEqual([id, en.rules[id].draft === null, en.rules[id].vague === null])
      expect(label.length).toBeLessThan(32)
    }
    const shared = (catalog: Catalog) =>
      tracePrompt(catalog.prompt, (id) => catalog.rules[id].quote)
        .map(({ rules }) => rules.join('+'))
        .filter(Boolean)
        .sort()
    expect(shared(text)).toEqual(shared(en))
  })

  it('calls every choice and control by the name on its button', () => {
    const { status, review, agreement, lab, rules, compare } = text
    for (const name of [status.met, status.missed]) expect(review.help.rule).toContain(`<b>${name}</b>`)
    for (const name of [status.triggered, status.clear]) expect(review.help.penalty).toContain(`<b>${name}</b>`)
    expect(review.help.open).toContain(`<b>${status.unreviewed}</b>`)
    expect(lab.copiedNote).toContain(`“${lab.early}”`)
    const same = (a: string, b: string) => a.toLocaleLowerCase(locale).includes(b.toLocaleLowerCase(locale))
    for (const [summary, name] of [
      [agreement.pass, status.met],
      [agreement.pass, status.clear],
      [agreement.fail, status.missed],
      [agreement.fail, status.triggered],
      [agreement.outcomePass('A'), status.clear],
      [agreement.outcomeFail('A'), status.triggered],
      [lab.work.name, rules['09'].label],
      [compare.draft, compare.figure.before],
    ] as const)
      expect([summary, name, same(summary, name)]).toEqual([summary, name, true])
  })

  it('is stored in one spelling, without stray spaces', () => {
    expect(offenders(lines, (words) => words !== words.normalize('NFC'))).toEqual([])
    expect(offenders(lines, (words, key) => key !== 'slide.label' && (words !== words.trim() || words.includes('  ')))).toEqual([])
    expect(offenders(lines, (words) => /['"]/.test(words))).toEqual([])
  })

  it('loads as its own file and reads the same on screen', async () => {
    expect(await loadCatalog(locale)).toBe(text)
    const onScreen = everyLine(forScreen(text))
    expect(onScreen.map(({ key, words }) => [key, plain(words)])).toEqual([...lines])
    expect(offenders(lines, (words) => forFile(words) !== words)).toEqual([])
  })
})

const CLOSED: Record<Exclude<Locale, 'en'>, RegExp> = { zh: /[。？！：…]”?$|。<\/b>$/, hi: /[।?!:…]”?$/, es: /[.?!:…]”?$/ }

describe('punctuation', () => {
  it.each(TRANSLATIONS)('$locale ends sentences where English does', ({ locale, lines }) => {
    const mixed = [...ENGLISH]
      // "No." and "8:45 a. m." end in a period that belongs to the abbreviation.
      .filter(([key]) => key !== 'sheet.number' && !/[ap]\. m\.$/.test(lines.get(key) ?? ''))
      .map(([key, original]) => ({ key, original, words: lines.get(key) ?? '' }))
      .filter(({ original, words }) => /[.?!:…]”?$/.test(original) !== CLOSED[locale].test(words))
    expect(mixed).toEqual([])
  })

  it('uses full-width marks and even spacing in Chinese', () => {
    const lines = linesOf(zh)
    const HAN = '\\p{Script=Han}'
    expect(offenders(lines, (words) => new RegExp(`${HAN}[,.;:?!()]|[,;?!()]${HAN}`, 'u').test(words))).toEqual([])
    // Digits and Latin words get a space, except in clock times such as 上午9点 and 晚上11:45到凌晨0:15.
    const bare = (words: string) =>
      words.replace(/<\/?\w+>/g, '').replace(/(?:凌晨|早上|上午|中午|下午|晚上|跑?到|在)?\d{1,2}(?::\d\d|点)(?:之后|之前|之间)?/g, '，')
    expect(offenders(lines, (words) => new RegExp(`[\\dA-Za-z]${HAN}|${HAN}[\\dA-Za-z]`, 'u').test(bare(words)))).toEqual([])
  })

  it('ends Hindi sentences with a danda and writes digits as the controls do', () => {
    expect(offenders(linesOf(hi), (words) => /[ऀ-ॿ]\.|[०-९]| [।?!,:]/.test(words))).toEqual([])
  })

  it('opens every Spanish question it closes', () => {
    const count = (words: string, mark: string) => words.split(mark).length
    expect(offenders(linesOf(es), (words) => count(words, '¿') !== count(words, '?') || count(words, '¡') !== count(words, '!'))).toEqual([])
    expect(offenders(linesOf(es), (words) => /[ap]\. ?m(?!\.)|\d%/.test(words))).toEqual([])
  })
})
