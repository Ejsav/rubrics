import { type Finding, headlineFindings } from '../../domain/explain.ts'
import { formatScore } from '../../domain/rubric.ts'
import type { Catalog } from '../../i18n/en.ts'
import type { Outcome } from '../../state/useScenario.ts'

/** The whole result in one breath, for screen readers. */
export function spokenResult({ result, findings }: Outcome, { lab, reason, effect }: Catalog): string {
  const why = ({ id, reason: cause, weight, points }: Finding) => lab.announceRule(id, reason(cause), effect(weight, points))
  return lab.announce(formatScore(result.score.net), String(result.score.available), headlineFindings(findings).map(why))
}
