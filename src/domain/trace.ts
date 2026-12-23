import { RULE_IDS, type RuleId } from './rubric.ts'

export type PromptPart = { text: string; rules: readonly RuleId[] }

/** Cuts the request into plain text and the phrases that rules point back to, in reading order. */
export function tracePrompt(prompt: string, quoteOf: (id: RuleId) => string): PromptPart[] {
  const rulesByQuote = new Map<string, RuleId[]>()
  for (const id of RULE_IDS) rulesByQuote.set(quoteOf(id), [...(rulesByQuote.get(quoteOf(id)) ?? []), id])
  const phrases = [...rulesByQuote]
    .map(([text, rules]) => ({ text, rules, at: prompt.indexOf(text) }))
    .sort((a, b) => a.at - b.at)

  const parts: PromptPart[] = []
  let cursor = 0
  for (const { text, rules, at } of phrases) {
    if (at < cursor) throw new Error(`"${text}" is missing from the request or overlaps another quote.`)
    if (at > cursor) parts.push({ text: prompt.slice(cursor, at), rules: [] })
    parts.push({ text, rules })
    cursor = at + text.length
  }
  if (cursor < prompt.length) parts.push({ text: prompt.slice(cursor), rules: [] })
  return parts
}

/** Splits text around the first match of a phrase, for highlighting. */
export function splitAround(text: string, phrase: string): [before: string, match: string, after: string] {
  const at = text.indexOf(phrase)
  return at < 0 ? [text, '', ''] : [text.slice(0, at), phrase, text.slice(at + phrase.length)]
}
