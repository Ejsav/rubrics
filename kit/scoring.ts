// Pure functions. Import the two JSON files from the app, and pass the rules in.
// Times are local civil minutes in a synthetic week. Monday = 0, Sunday = 6.
export type Rule = { id: string, weight: number }
export type Status = "met" | "missed" | "clear" | "triggered" | "unreviewed"
export type Review = Partial<Record<string, Status>>
export type Example = { day: number, start: string, minutes: number, early5k: boolean }

export function evaluate(rules: readonly Rule[], review: Review) {
  let earned = 0, lost = 0, available = 0, remaining = 0, exposure = 0, reviewed = 0
  const seen = new Set<string>()
  const results = rules.map(({ id, weight }) => {
    if (seen.has(id) || !id || !Number.isInteger(weight) || weight === 0 || Math.abs(weight) > 100)
      throw new Error('Invalid or duplicate rule ' + id)
    seen.add(id)
    const status = review[id] ?? 'unreviewed'
    const pass = weight > 0
    if (pass) available += weight
    if (status === 'unreviewed') {
      if (pass) remaining += weight
      else exposure += weight
    } else {
      if (pass ? status !== 'met' && status !== 'missed' : status !== 'clear' && status !== 'triggered')
        throw new Error('Incompatible status for ' + id)
      reviewed++
    }
    const points = status === 'met' || status === 'triggered' ? weight : 0
    if (points > 0) earned += points
    if (points < 0) lost -= points
    return { id, status, points }
  })
  const net = earned - lost
  return {
    results, earned, deductions: lost, net, available, reviewed, total: rules.length,
    complete: reviewed === rules.length, low: net + exposure, high: net + remaining
  }
}

// Endpoints are exclusive. Return the number of minutes inside each window.
// Split each calendar day independently, including sessions that cross midnight.
export function overlaps(day: number, start: string, minutes: number) {
  if (!Number.isInteger(day) || day < 0 || day > 6 || typeof start !== 'string' ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(start) ||
      !Number.isInteger(minutes) || minutes < 1 || minutes > 1440)
    throw new Error('Use a valid weekday, 24-hour HH:MM and 1 to 1440 minutes.')
  const [hour, minute] = start.split(':').map(Number)
  const from = 60 * hour + minute
  const until = from + minutes
  let work = 0, night = 0
  const overlap = (a: number, b: number) => Math.max(0, Math.min(until, b) - Math.max(from, a))
  for (let offset = 0; offset * 1440 < until; offset++) {
    const base = offset * 1440
    if ((day + offset) % 7 < 5) work += overlap(base + 540, base + 1020)
    night += overlap(base, base + 300) + overlap(base + 1380, base + 1440)
  }
  return { work, night, endDay: (day + Math.floor(until / 1440)) % 7, endMinute: until % 1440 }
}

// Controlled illustration only. All unrelated checks pass by assumption.
// The early-distance toggle represents a requirement elsewhere in the sample plan.
export function demo(rules: readonly Rule[], example: Example) {
  const { day, start, minutes, early5k } = example
  if (typeof early5k !== 'boolean') throw new Error('Choose whether an early 5K is required.')
  const evidence = overlaps(day, start, minutes)
  const review: Review = {}
  for (const r of rules) review[r.id] = r.weight > 0 ? 'met' : 'clear'
  review['09'] = evidence.work ? 'missed' : 'met'
  review['13'] = evidence.night ? 'triggered' : 'clear'
  review['14'] = early5k ? 'triggered' : 'clear'
  return { review, evidence, score: evaluate(rules, review) }
}

export function compare(rules: readonly Rule[], a: Review, b: Review) {
  const first = evaluate(rules, a), second = evaluate(rules, b)
  const shared = first.results.flatMap((left,i) => {
    const right = second.results[i]
    if (left.status === 'unreviewed' || right.status === 'unreviewed') return []
    return [{ id: left.id, a: left.status, b: right.status, delta: right.points - left.points }]
  })
  const differences = shared.filter(item => item.a !== item.b)
  const agreed = shared.length - differences.length
  return { shared: shared.length, agreed, differences, fraction: shared.length ? agreed / shared.length : null }
}
