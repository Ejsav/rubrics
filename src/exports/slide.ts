import { type Finding, headlineFindings, LIVE_RULES, sessionSpan } from '../domain/explain.ts'
import { formatPoints, formatScore, ruleById, TOTALS } from '../domain/rubric.ts'
import { type Example, runScenario } from '../domain/scenario.ts'
import { DAY_MINUTES, isWeekday, MONDAY, SATURDAY } from '../domain/time.ts'
import { conflictsFor, place, type Span, ticksFor, viewFor, type Zone, zonesWithin } from '../domain/timeline.ts'
import { CORNER, lanePath, pointOn } from '../features/track/track.ts'
import { type Catalog, en } from '../i18n/en.ts'
import type { Locale } from '../i18n/locale.ts'
import { unmarked } from '../i18n/rich.tsx'
import type { Outcome } from '../state/useScenario.ts'
import { fileName } from './download.ts'

export type SlideFormat = { id: keyof Catalog['slide']['formats']; width: number; height: number }

export const SLIDE_FORMATS: readonly [SlideFormat, ...SlideFormat[]] = [
  { id: 'wide', width: 3840, height: 2160 },
  { id: 'page', width: 2400, height: 1600 },
  { id: 'social', width: 2400, height: 1260 },
]

/** Everything is laid out on a sheet at least this wide, then scaled to the pixels asked for. */
const BASE_WIDTH = 1200
const MARGIN = 60

const COLORS = {
  green: '#092d2d',
  raised: '#0f3937',
  zone: '#1a4a45',
  night: '#051f20',
  line: '#2f5f58',
  lane: '#468473',
  mist: '#d3e6df',
  soft: '#a9c6bc',
  lime: '#c3f566',
  salmon: '#ffbaa8',
  white: '#ffffff',
}

/** The typefaces and spacing of the page's language, straight from the design tokens. */
function readType() {
  const tokens = getComputedStyle(document.documentElement)
  const family = (name: string) => tokens.getPropertyValue(name).trim()
  const share = (name: string) => Number.parseFloat(tokens.getPropertyValue(name))
  return {
    display: (size: number, weight = 700) => `${weight} ${size}px ${family('--display')}`,
    body: (size: number, weight = 400) => `${weight} ${size}px ${family('--body')}`,
    mono: (size: number) => `400 ${size}px ${family('--mono')}`,
    /** Line height for headlines, and letter spacing as shares of the size. */
    tight: share('--tight'),
    track: share('--track'),
    spaced: share('--spaced'),
  }
}
type Type = ReturnType<typeof readType>

/** Canvas text silently falls back to a system font unless the web fonts are ready first. */
export function loadSlideFonts(text: Catalog) {
  const { display, body, mono } = readType()
  // Some faces only cover one script, and load only when the sample contains it.
  const sample = `Aa 0 ${text.lab.question}`
  return Promise.all([display(50), body(20), body(20, 700), mono(16)].map((font) => document.fonts.load(font, sample)))
}

type Pen = { ctx: CanvasRenderingContext2D; type: Type; text: Catalog }
type Style = { font: string; color: string; align?: CanvasTextAlign; spacing?: number }
type Block = Style & { leading: number }

function write({ ctx }: Pen, words: string, x: number, y: number, style: Style): number {
  ctx.font = style.font
  ctx.fillStyle = style.color
  ctx.textAlign = style.align ?? 'left'
  ctx.letterSpacing = `${style.spacing ?? 0}px`
  ctx.fillText(words, x, y)
  return ctx.measureText(words).width
}

function widthOf({ ctx }: Pen, words: string, { font, spacing = 0 }: Style): number {
  ctx.font = font
  ctx.letterSpacing = `${spacing}px`
  return ctx.measureText(words).width
}

/**
 * The parts of a sentence that have to stay whole. Most languages break at spaces. Chinese has none
 * and can break after any character, as long as no line starts with a closing mark or ends with an opening one.
 */
export const breakable = (sentence: string): string[] =>
  (/\p{Script=Han}/u.test(sentence)
    ? sentence.match(/[“‘（《]*(?:\p{Script=Han}|[^ \p{Script=Han}“‘（《，。、；：？！”’）》]+)[，。、；：？！”’）》]* ?/gu)
    : sentence.match(/[^ ]+ ?/g)) ?? []

function wrap(pen: Pen, sentence: string, width: number, style: Style): string[] {
  const lines: string[] = []
  let line = ''
  for (const part of breakable(sentence)) {
    if (line && widthOf(pen, (line + part).trimEnd(), style) > width) {
      lines.push(line.trimEnd())
      line = ''
    }
    line += part
  }
  return [...lines, line.trimEnd()]
}

/**
 * The same number of lines, but of similar length, the way the page sets its own headlines.
 * Chinese breaks after its comma when that takes no extra line, so words stay whole.
 */
function balance(pen: Pen, sentence: string, width: number, style: Style): string[] {
  let lines = wrap(pen, sentence, width, style)
  const clauses = sentence.split(/(?<=，)/)
  if (clauses.length === lines.length && clauses.every((clause) => widthOf(pen, clause, style) <= width)) return clauses
  for (let narrower = width - 8; narrower > 0; narrower -= 8) {
    const next = wrap(pen, sentence, narrower, style)
    if (next.length > lines.length) break
    lines = next
  }
  return lines
}

/** Writes lines and returns the baseline for whatever follows them. */
function stack(pen: Pen, lines: readonly string[], x: number, y: number, style: Block): number {
  lines.forEach((line, i) => write(pen, line, x, y + i * style.leading, style))
  return y + lines.length * style.leading
}

function hatch({ ctx }: Pen, box: { x: number; y: number; w: number; h: number }, slope: 1 | -1) {
  ctx.save()
  ctx.beginPath()
  ctx.rect(box.x, box.y, box.w, box.h)
  ctx.clip()
  ctx.fillStyle = COLORS.green
  ctx.fillRect(box.x, box.y, box.w, box.h)
  ctx.beginPath()
  for (let x = box.x - box.h; x < box.x + box.w + box.h; x += 9) {
    ctx.moveTo(x, slope > 0 ? box.y + box.h : box.y)
    ctx.lineTo(x + box.h, slope > 0 ? box.y : box.y + box.h)
  }
  ctx.strokeStyle = COLORS.salmon
  ctx.lineWidth = 3.4
  ctx.stroke()
  ctx.restore()
}

function drawTrack({ ctx }: Pen, width: number, progress: number) {
  const scale = 0.62
  ctx.save()
  ctx.translate(width - CORNER.width * scale, 0)
  ctx.scale(scale, scale)
  ctx.lineCap = 'round'
  for (const lane of CORNER.lanes) {
    ctx.strokeStyle = lane === 0 ? COLORS.lime : COLORS.lane
    ctx.lineWidth = lane === 0 ? 5 : 2.2
    ctx.stroke(new Path2D(lanePath(CORNER, lane)))
  }
  const [x, y] = pointOn(CORNER, 0, progress)
  for (const [radius, color] of [
    [19, COLORS.green],
    [12, COLORS.lime],
  ] as const) {
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()
  }
  ctx.restore()
}

const TIMELINE = { days: 26, plot: 74, bar: 38, axis: 36, brackets: 26 }

function drawTimeline(pen: Pen, width: number, example: Example, top: number) {
  const { ctx, type, text } = pen
  const session = sessionSpan(example)
  const view = viewFor(session)
  // The axis bleeds off both edges, so the run reads as part of a longer day.
  const at = (minute: number) => (place(minute, view) / 100) * width
  const box = (span: Span) => ({ x: at(span.from), w: at(span.to) - at(span.from) })
  const y = top + TIMELINE.days
  const bottom = y + TIMELINE.plot

  const heading: Style = { font: type.body(15, 700), color: COLORS.white }
  const dayStart = view.from < 0 ? at(0) + 8 : MARGIN
  write(pen, text.day(example.day), dayStart, y - 11, heading)
  const next = text.day(example.day + 1)
  // Too close to the edge there is no room for the name, and the run never reaches that day.
  if (at(DAY_MINUTES) + 8 + widthOf(pen, next, heading) < width - MARGIN / 2)
    write(pen, next, at(DAY_MINUTES) + 8, y - 11, heading)

  ctx.fillStyle = COLORS.raised
  ctx.fillRect(0, y, width, TIMELINE.plot)
  for (const zone of zonesWithin(example.day, view)) {
    const { x, w } = box(zone)
    ctx.fillStyle = zone.kind === 'work' ? COLORS.zone : COLORS.night
    ctx.fillRect(x, y, w, TIMELINE.plot)
    const { name } = text.lab[zone.kind]
    // The label belongs to the end of the zone the run is not using.
    const used = conflictsFor(example.day, session).some((c) => c.kind === zone.kind && c.offset === zone.offset)
    const rightSide = zone.from >= session.from || !used
    const free = rightSide ? { from: Math.max(zone.from, session.to), to: zone.to } : { from: zone.from, to: session.from }
    const room = box(free)
    const style: Style = { font: type.body(14, 700), color: COLORS.mist, align: 'center' }
    const left = Math.max(room.x, MARGIN / 2)
    const right = Math.min(room.x + room.w, width - MARGIN / 2)
    // The clock time beside the bar sits lower in the plot, so the label can share its column.
    if (right - left > widthOf(pen, name, style) + 24) write(pen, name, (left + right) / 2, y + 17, style)
  }

  for (const tick of ticksFor(view)) {
    const x = at(tick.at)
    ctx.fillStyle = tick.at % DAY_MINUTES === 0 ? COLORS.soft : COLORS.line
    ctx.fillRect(x - 0.5, bottom, 1, tick.room === null ? 5 : 8)
    if (tick.at % DAY_MINUTES === 0) ctx.fillRect(x - 0.5, y - 22, 1, TIMELINE.plot + 22)
    if (tick.room === null || x < 24 || x > width - 24) continue
    write(pen, text.timeShort(tick.at), x, bottom + 23, { font: type.body(13.5), color: COLORS.soft, align: 'center' })
  }

  const barY = y + (TIMELINE.plot - TIMELINE.bar) / 2 + 6
  const bar = box(session)
  ctx.fillStyle = COLORS.lime
  ctx.fillRect(bar.x, barY, bar.w, TIMELINE.bar)
  const conflicts = conflictsFor(example.day, session)
  for (const zone of conflicts) hatch(pen, { ...box(zone), y: barY, h: TIMELINE.bar }, zone.kind === 'work' ? 1 : -1)

  const clock: Style = { font: type.display(21), color: COLORS.white }
  write(pen, text.time(session.from), bar.x - 12, barY + 26, { ...clock, align: 'right' })
  write(pen, text.time(session.to), bar.x + bar.w + 12, barY + 26, clock)

  drawBrackets(pen, width, conflicts, box, bottom + TIMELINE.axis)
}

function drawBrackets(
  pen: Pen,
  sheetWidth: number,
  conflicts: readonly Zone[],
  box: (span: Span) => { x: number; w: number },
  y: number,
) {
  const { ctx, type, text } = pen
  const style: Style = { font: type.body(16, 700), color: COLORS.salmon }
  let edge = -Infinity
  for (const zone of conflicts) {
    const { x, w } = box(zone)
    const inside = zone.kind === 'work' ? text.lab.insideWork : text.lab.insideNight
    const words = unmarked(inside(text.duration(zone.to - zone.from)))
    ctx.fillStyle = COLORS.salmon
    ctx.fillRect(x, y, w, 2)
    ctx.fillRect(x, y - 5, 2, 7)
    ctx.fillRect(x + w - 2, y - 5, 2, 7)
    const width = widthOf(pen, words, style)
    const start = Math.min(Math.max(x + w / 2 - width / 2, MARGIN), sheetWidth - MARGIN - width)
    // A very long run can cross several zones close together. The bracket stays, the crowded label goes.
    if (start < edge) continue
    write(pen, words, start, y + 20, style)
    edge = start + width + 16
  }
}

/** The basis for a rule: the runner's words when there are any, otherwise the judgment behind it. */
function basisOf({ rules, lab, quoted }: Catalog, id: Finding['id']): { title: string; words: string } {
  const { quote, beyond } = rules[id]
  return ruleById(id).basis === 'Prompt' || !beyond
    ? { title: lab.requestSaid, words: quoted(quote) }
    : { title: lab.myJudgment, words: beyond }
}

const large = ({ type }: Pen): Block => ({ font: type.body(19.5), color: COLORS.white, leading: 25 })
const small = ({ type }: Pen): Block => ({ font: type.body(14.5), color: COLORS.mist, leading: 18.5 })
const GUTTER = 36

/** One finding gets its source beside it. Two or three share the row, each with its source underneath. */
function layoutFindings(pen: Pen, sheetWidth: number, findings: readonly Finding[]) {
  const LARGE = large(pen)
  const SMALL = small(pen)
  const shown = headlineFindings(findings)
  const alone = shown.length === 1
  const count = alone ? 2 : shown.length
  const width = (sheetWidth - 2 * MARGIN - GUTTER * (count - 1)) / count
  const columns = shown.map((finding) => {
    const { title, words } = basisOf(pen.text, finding.id)
    const reason = wrap(pen, pen.text.reason(finding.reason), width, LARGE)
    const source = wrap(pen, words, width, alone ? LARGE : SMALL)
    const height = alone
      ? 57 + (Math.max(reason.length, source.length) - 1) * LARGE.leading
      : 57 + reason.length * LARGE.leading + 26 + (source.length - 1) * SMALL.leading
    return { finding, title, reason, source, height }
  })
  return { columns, alone, width, height: Math.max(...columns.map((column) => column.height)) + 6 }
}

function drawFindings(pen: Pen, layout: ReturnType<typeof layoutFindings>, top: number) {
  const { ctx, type, text } = pen
  const LARGE = large(pen)
  const { columns, alone, width } = layout
  columns.forEach(({ finding: { id, active, points, weight }, title, reason, source }, i) => {
    const x = MARGIN + i * (width + GUTTER)
    const accent = active ? COLORS.salmon : COLORS.lime
    ctx.fillStyle = accent
    ctx.fillRect(x, top, width, 2)
    const idWidth = write(pen, id, x, top + 28, { font: type.mono(16), color: COLORS.soft })
    write(pen, text.rules[id].label, x + idWidth + 10, top + 28, { font: type.body(17, 700), color: COLORS.white })
    write(pen, weight > 0 ? text.lab.outOf(String(points), weight) : formatPoints(points), x + width, top + 28, {
      font: type.display(18),
      color: accent,
      align: 'right',
    })
    const next = stack(pen, reason, x, top + 57, LARGE)

    if (alone) {
      const beside = x + width + GUTTER
      ctx.fillStyle = COLORS.line
      ctx.fillRect(beside, top, width, 2)
      write(pen, title, beside, top + 28, { font: type.body(15, 700), color: COLORS.soft })
      stack(pen, source, beside, top + 57, { ...LARGE, color: COLORS.mist })
    } else {
      write(pen, title, x, next + 6, { font: type.body(13.5, 700), color: COLORS.soft })
      stack(pen, source, x, next + 26, small(pen))
    }
  })
}

/** Monday for a weekend run and Saturday for a weekday run, so the slide always shows what the day changes. */
const otherDay = (day: number) => (isWeekday(day) ? SATURDAY : MONDAY)

const BLOCKS = {
  top: 46,
  score: 88,
  timeline: Object.values(TIMELINE).reduce((sum, size) => sum + size, 0) - TIMELINE.bar,
  bottom: 60,
}
const TIGHTEST = 20
const TITLE_WIDTH = 720

export function drawSlide(
  ctx: CanvasRenderingContext2D,
  pixels: { width: number; height: number },
  { example, result, findings }: Outcome,
  text: Catalog,
) {
  const type = readType()
  const pen: Pen = { ctx, type, text }
  ctx.setTransform(1, 0, 0, 1, 0, 0)

  const size = type.tight > 1.25 ? 44 : 50
  const title: Block = { font: type.display(size), color: COLORS.white, spacing: type.track * size, leading: type.tight * size }
  const question = balance(pen, text.slide.question(text.time(sessionSpan(example).from)), TITLE_WIDTH, title)
  const opening = 32 + question.length * title.leading

  // Blocks keep their size and taller formats get more air. When three findings need the room,
  // the whole sheet grows instead, which makes everything on it slightly smaller.
  const fixed = Object.values(BLOCKS).reduce((sum, height) => sum + height, opening)
  const needed = fixed + layoutFindings(pen, BASE_WIDTH, findings).height + 3 * TIGHTEST
  const width = Math.max(BASE_WIDTH, (needed * pixels.width) / pixels.height)
  const scale = pixels.width / width
  const height = pixels.height / scale
  const layout = layoutFindings(pen, width, findings)
  const spare = height - fixed - layout.height

  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = COLORS.green
  ctx.fillRect(0, 0, width, height)
  drawTrack(pen, width, 0.18 + (0.66 * (result.score.net - 365)) / (TOTALS.available - 365))

  let y = BLOCKS.top
  ctx.fillStyle = COLORS.lime
  ctx.fillRect(MARGIN, y + 3, 17, 4)
  write(pen, text.slide.label, MARGIN + 29, y + 10, {
    font: type.body(12, 700),
    color: COLORS.lime,
    spacing: type.spaced * 14,
  })
  stack(pen, question, MARGIN, y + 17 + title.leading, title)

  y += opening + spare * 0.42
  const net = formatScore(result.score.net)
  const netWidth = write(pen, net, MARGIN - 4, y + 84, { font: type.display(116), color: COLORS.white, spacing: -5 })
  const beside = MARGIN + netWidth + 14
  const { from, to } = sessionSpan(example)
  write(pen, text.slide.when(text.day(example.day), text.slot(from, to, example.day)), beside, y + 47, {
    font: type.body(21, 700),
    color: COLORS.white,
  })
  write(pen, text.slide.ofPoints(TOTALS.available), beside, y + 81, { font: type.display(25, 500), color: COLORS.soft })

  const day = otherDay(example.day)
  const other = formatScore(runScenario({ ...example, day }).score.net)
  const right: Style = { font: type.body(16), color: COLORS.mist, align: 'right' }
  write(pen, text.slide.otherDay(text.day(day)), width - MARGIN, y + 27, right)
  write(pen, other, width - MARGIN, y + 81, { ...right, font: type.display(56), spacing: -2 })

  y += BLOCKS.score + spare * 0.27
  drawTimeline(pen, width, example, y)
  y += BLOCKS.timeline + spare * 0.31
  drawFindings(pen, layout, y)

  write(pen, text.slide.note(LIVE_RULES, TOTALS.rules - LIVE_RULES.length), MARGIN, height - 28, {
    font: type.body(12.5),
    color: COLORS.soft,
  })
}

export function renderSlide(outcome: Outcome, format: SlideFormat, text: Catalog): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = format.width
  canvas.height = format.height
  const ctx = canvas.getContext('2d')
  if (!ctx) return Promise.reject(new Error('This browser could not open a canvas.'))
  drawSlide(ctx, format, outcome, text)
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('The canvas returned no image.'))
    }, 'image/png')
  })
}

/** File names stay in plain English letters, which every system can store. */
export const slideName = ({ day, start, minutes }: Example, { width, height }: SlideFormat, locale: Locale) =>
  fileName(`5k-rubric-${en.day(day).toLowerCase()}-${start.replace(':', '')}-${minutes}min-${width}x${height}`, 'png', locale)
