import { describeSlot, type Finding, headlineFindings, sessionSpan } from '../domain/explain.ts'
import { formatPoints, formatScore, ruleById, TOTALS } from '../domain/rubric.ts'
import { type Example, runScenario } from '../domain/scenario.ts'
import { DAY_MINUTES, dayName, formatDuration, formatTime, isWeekday } from '../domain/time.ts'
import { conflictsFor, place, type Span, ticksFor, viewFor, type Zone, zonesWithin } from '../domain/timeline.ts'
import { traceFor } from '../domain/trace.ts'
import { CORNER, lanePath, runnerAt } from '../features/masthead/track.ts'
import type { Outcome } from '../state/useScenario.ts'
import { tie } from '../ui/text.ts'

export type SlideFormat = { id: string; name: string; width: number; height: number }

export const SLIDE_FORMATS = [
  { id: 'wide', name: 'Slide, 16:9', width: 3840, height: 2160 },
  { id: 'page', name: 'Page, 3:2', width: 2400, height: 1600 },
  { id: 'social', name: 'Link card', width: 2400, height: 1260 },
] as const satisfies readonly SlideFormat[]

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

const display = (size: number, weight = 700) => `${weight} ${size}px "Space Grotesk"`
const body = (size: number, weight = 400) => `${weight} ${size}px "DM Sans"`
const mono = (size: number) => `400 ${size}px "DM Mono"`

/** Canvas text silently falls back to a system font unless the web fonts are ready first. */
export const loadSlideFonts = () =>
  Promise.all([display(50), body(20), body(20, 700), mono(16)].map((font) => document.fonts.load(font)))

type Text = { font: string; color: string; align?: CanvasTextAlign; spacing?: number }

function write(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, style: Text): number {
  ctx.font = style.font
  ctx.fillStyle = style.color
  ctx.textAlign = style.align ?? 'left'
  ctx.letterSpacing = `${style.spacing ?? 0}px`
  ctx.fillText(text, x, y)
  return ctx.measureText(text).width
}

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number, { font, spacing = 0 }: Text): string[] {
  ctx.font = font
  ctx.letterSpacing = `${spacing}px`
  const lines: string[] = []
  for (const word of text.split(' ')) {
    const last = lines.at(-1)
    if (last !== undefined && ctx.measureText(`${last} ${word}`).width <= width) lines[lines.length - 1] = `${last} ${word}`
    else lines.push(word)
  }
  return lines
}

type Style = Text & { leading: number }

/** Writes lines and returns the baseline for whatever follows them. */
function stack(ctx: CanvasRenderingContext2D, lines: readonly string[], x: number, y: number, style: Style): number {
  lines.forEach((line, i) => write(ctx, line, x, y + i * style.leading, style))
  return y + lines.length * style.leading
}

function hatch(ctx: CanvasRenderingContext2D, box: { x: number; y: number; w: number; h: number }, slope: 1 | -1) {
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

function drawTrack(ctx: CanvasRenderingContext2D, width: number, progress: number) {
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
  const [x, y] = runnerAt(CORNER, progress)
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

function drawTimeline(ctx: CanvasRenderingContext2D, width: number, example: Example, top: number) {
  const session = sessionSpan(example)
  const view = viewFor(session)
  // The axis bleeds off both edges, so the run reads as part of a longer day.
  const at = (minute: number) => (place(minute, view) / 100) * width
  const box = (span: Span) => ({ x: at(span.from), w: at(span.to) - at(span.from) })
  const y = top + TIMELINE.days
  const bottom = y + TIMELINE.plot

  const heading: Text = { font: body(15, 700), color: COLORS.white }
  const dayStart = view.from < 0 ? at(0) + 8 : MARGIN
  write(ctx, dayName(example.day), dayStart, y - 11, heading)
  const next = dayName(example.day + 1)
  ctx.font = heading.font
  // Too close to the edge there is no room for the name, and the run never reaches that day.
  if (at(DAY_MINUTES) + 8 + ctx.measureText(next).width < width - MARGIN / 2)
    write(ctx, next, at(DAY_MINUTES) + 8, y - 11, heading)

  ctx.fillStyle = COLORS.raised
  ctx.fillRect(0, y, width, TIMELINE.plot)
  for (const zone of zonesWithin(example.day, view)) {
    const { x, w } = box(zone)
    ctx.fillStyle = zone.kind === 'work' ? COLORS.zone : COLORS.night
    ctx.fillRect(x, y, w, TIMELINE.plot)
    const name = zone.kind === 'work' ? 'Work hours' : 'Overnight'
    // The label belongs to the end of the zone the run is not using.
    const used = conflictsFor(example.day, session).some((c) => c.kind === zone.kind && c.offset === zone.offset)
    const rightSide = zone.from >= session.from || !used
    const free = rightSide ? { from: Math.max(zone.from, session.to), to: zone.to } : { from: zone.from, to: session.from }
    const room = box(free)
    const style: Text = { font: body(14, 700), color: COLORS.mist, align: 'center' }
    ctx.font = style.font
    const left = Math.max(room.x, MARGIN / 2)
    const right = Math.min(room.x + room.w, width - MARGIN / 2)
    // The clock time beside the bar sits lower in the plot, so the label can share its column.
    if (right - left > ctx.measureText(name).width + 24) write(ctx, name, (left + right) / 2, y + 17, style)
  }

  for (const tick of ticksFor(view)) {
    const x = at(tick.at)
    ctx.fillStyle = tick.at % DAY_MINUTES === 0 ? COLORS.soft : COLORS.line
    ctx.fillRect(x - 0.5, bottom, 1, tick.label ? 8 : 5)
    if (tick.at % DAY_MINUTES === 0) ctx.fillRect(x - 0.5, y - 22, 1, TIMELINE.plot + 22)
    if (!tick.label || x < 24 || x > width - 24) continue
    write(ctx, tick.label, x, bottom + 23, { font: body(13.5), color: COLORS.soft, align: 'center' })
  }

  const barY = y + (TIMELINE.plot - TIMELINE.bar) / 2 + 6
  const bar = box(session)
  ctx.fillStyle = COLORS.lime
  ctx.fillRect(bar.x, barY, bar.w, TIMELINE.bar)
  const conflicts = conflictsFor(example.day, session)
  for (const zone of conflicts) hatch(ctx, { ...box(zone), y: barY, h: TIMELINE.bar }, zone.kind === 'work' ? 1 : -1)

  const clock: Text = { font: display(21), color: COLORS.white }
  write(ctx, formatTime(session.from), bar.x - 12, barY + 26, { ...clock, align: 'right' })
  write(ctx, formatTime(session.to), bar.x + bar.w + 12, barY + 26, clock)

  drawBrackets(ctx, width, conflicts, box, bottom + TIMELINE.axis)
}

function drawBrackets(
  ctx: CanvasRenderingContext2D,
  sheetWidth: number,
  conflicts: readonly Zone[],
  box: (span: Span) => { x: number; w: number },
  y: number,
) {
  const style: Text = { font: body(16, 700), color: COLORS.salmon }
  let edge = -Infinity
  for (const zone of conflicts) {
    const { x, w } = box(zone)
    const text = `${formatDuration(zone.to - zone.from)} ${zone.kind === 'work' ? 'inside work hours' : 'overnight'}`
    ctx.fillStyle = COLORS.salmon
    ctx.fillRect(x, y, w, 2)
    ctx.fillRect(x, y - 5, 2, 7)
    ctx.fillRect(x + w - 2, y - 5, 2, 7)
    ctx.font = style.font
    ctx.letterSpacing = '0px'
    const width = ctx.measureText(text).width
    const start = Math.min(Math.max(x + w / 2 - width / 2, MARGIN), sheetWidth - MARGIN - width)
    // A very long run can cross several zones close together. The bracket stays, the crowded label goes.
    if (start < edge) continue
    write(ctx, text, start, y + 20, style)
    edge = start + width + 16
  }
}

/** The basis for a rule: the runner's words when there are any, otherwise the judgment behind it. */
function basisOf(id: string): { title: string; text: string } {
  const { quote, beyond } = traceFor(id)
  return ruleById(id).basis === 'Prompt' || !beyond
    ? { title: 'The request said', text: `“${quote}”` }
    : { title: 'My judgment', text: beyond }
}

const LARGE: Style = { font: body(19.5), color: COLORS.white, leading: 25 }
const SMALL: Style = { font: body(14.5), color: COLORS.mist, leading: 18.5 }
const GUTTER = 36

/** One finding gets its source beside it. Two or three share the row, each with its source underneath. */
function layoutFindings(ctx: CanvasRenderingContext2D, sheetWidth: number, findings: readonly Finding[]) {
  const shown = headlineFindings(findings)
  const alone = shown.length === 1
  const count = alone ? 2 : shown.length
  const width = (sheetWidth - 2 * MARGIN - GUTTER * (count - 1)) / count
  const columns = shown.map((finding) => {
    const { title, text } = basisOf(finding.id)
    const reason = wrap(ctx, tie(finding.reason), width, LARGE)
    const source = wrap(ctx, tie(text), width, alone ? LARGE : SMALL)
    const height = alone
      ? 57 + (Math.max(reason.length, source.length) - 1) * LARGE.leading
      : 57 + reason.length * LARGE.leading + 26 + (source.length - 1) * SMALL.leading
    return { finding, title, reason, source, height }
  })
  return { columns, alone, width, height: Math.max(...columns.map((column) => column.height)) + 6 }
}

function drawFindings(ctx: CanvasRenderingContext2D, layout: ReturnType<typeof layoutFindings>, top: number) {
  const { columns, alone, width } = layout
  columns.forEach(({ finding, title, reason, source }, i) => {
    const x = MARGIN + i * (width + GUTTER)
    const accent = finding.active ? COLORS.salmon : COLORS.lime
    ctx.fillStyle = accent
    ctx.fillRect(x, top, width, 2)
    const idWidth = write(ctx, finding.id, x, top + 28, { font: mono(16), color: COLORS.soft })
    write(ctx, finding.label, x + idWidth + 10, top + 28, { font: body(17, 700), color: COLORS.white })
    const points = finding.weight > 0 ? `${finding.points} of ${finding.weight}` : formatPoints(finding.points)
    write(ctx, points, x + width, top + 28, { font: display(18), color: accent, align: 'right' })
    const next = stack(ctx, reason, x, top + 57, LARGE)

    if (alone) {
      const beside = x + width + GUTTER
      ctx.fillStyle = COLORS.line
      ctx.fillRect(beside, top, width, 2)
      write(ctx, title, beside, top + 28, { font: body(15, 700), color: COLORS.soft })
      stack(ctx, source, beside, top + 57, { ...LARGE, color: COLORS.mist })
    } else {
      write(ctx, title, x, next + 6, { font: body(13.5, 700), color: COLORS.soft })
      stack(ctx, source, x, next + 26, SMALL)
    }
  })
}

/** Monday for a weekend run and Saturday for a weekday run, so the slide always shows what the day changes. */
const otherDay = (day: number) => (isWeekday(day) ? 5 : 0)

const BLOCKS = {
  top: 46,
  opening: 134,
  score: 88,
  timeline: Object.values(TIMELINE).reduce((sum, size) => sum + size, 0) - TIMELINE.bar,
  bottom: 60,
}
const TIGHTEST = 20

export function drawSlide(ctx: CanvasRenderingContext2D, pixels: { width: number; height: number }, outcome: Outcome) {
  const { example, result, findings } = outcome
  ctx.setTransform(1, 0, 0, 1, 0, 0)

  // Blocks keep their size and taller formats get more air. When three findings need the room,
  // the whole sheet grows instead, which makes everything on it slightly smaller.
  const fixed = Object.values(BLOCKS).reduce((sum, size) => sum + size, 0)
  const needed = fixed + layoutFindings(ctx, BASE_WIDTH, findings).height + 3 * TIGHTEST
  const width = Math.max(BASE_WIDTH, (needed * pixels.width) / pixels.height)
  const scale = pixels.width / width
  const height = pixels.height / scale
  const layout = layoutFindings(ctx, width, findings)
  const spare = height - fixed - layout.height

  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = COLORS.green
  ctx.fillRect(0, 0, width, height)
  drawTrack(ctx, width, 0.18 + (0.66 * (result.score.net - 365)) / (TOTALS.available - 365))

  let y = BLOCKS.top
  ctx.fillStyle = COLORS.lime
  ctx.fillRect(MARGIN, y + 3, 17, 4)
  write(ctx, '5K RUBRIC LAB   /   ILLUSTRATIVE SCENARIO', MARGIN + 29, y + 10, {
    font: body(12, 700),
    color: COLORS.lime,
    spacing: 1.7,
  })
  const title: Style = { font: display(50), color: COLORS.white, spacing: -1.2, leading: 51 }
  const question = `What changes when a run starts at ${formatTime(sessionSpan(example).from)}?`
  stack(ctx, wrap(ctx, tie(question), 720, title), MARGIN, y + 68, title)

  y += BLOCKS.opening + spare * 0.42
  const net = formatScore(result.score.net)
  const netWidth = write(ctx, net, MARGIN - 4, y + 84, { font: display(116), color: COLORS.white, spacing: -5 })
  const beside = MARGIN + netWidth + 14
  write(ctx, `${dayName(example.day)}, ${describeSlot(example)}`, beside, y + 47, { font: body(21, 700), color: COLORS.white })
  write(ctx, `of ${TOTALS.available} points`, beside, y + 81, { font: display(25, 500), color: COLORS.soft })

  const day = otherDay(example.day)
  const other = formatScore(runScenario({ ...example, day }).score.net)
  const right: Text = { font: body(16), color: COLORS.mist, align: 'right' }
  write(ctx, `The same run on ${dayName(day)}`, width - MARGIN, y + 27, right)
  write(ctx, other, width - MARGIN, y + 81, { ...right, font: display(56), spacing: -2 })

  y += BLOCKS.score + spare * 0.27
  drawTimeline(ctx, width, example, y)
  y += BLOCKS.timeline + spare * 0.31
  drawFindings(ctx, layout, y)

  write(ctx, 'Only rules 09, 13 and 14 respond to the run. The other 11 are assumed to pass.', MARGIN, height - 28, {
    font: body(12.5),
    color: COLORS.soft,
  })
}

export function renderSlide(outcome: Outcome, format: SlideFormat): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = format.width
  canvas.height = format.height
  const ctx = canvas.getContext('2d')
  if (!ctx) return Promise.reject(new Error('This browser could not open a canvas.'))
  drawSlide(ctx, format, outcome)
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('The canvas returned no image.'))
    }, 'image/png')
  })
}

export const slideName = ({ day, start, minutes }: Example, { width, height }: SlideFormat) =>
  `5k-rubric-${dayName(day).toLowerCase()}-${start.replace(':', '')}-${minutes}min-${width}x${height}.png`
