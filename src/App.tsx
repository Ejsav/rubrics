import { lazy, Suspense, useRef } from 'react'
import type { Example } from './domain/scenario.ts'
import { Cases } from './features/cases/Cases.tsx'
import { Closing } from './features/closing/Closing.tsx'
import { Compare } from './features/compare/Compare.tsx'
import { Lab } from './features/lab/Lab.tsx'
import { Masthead } from './features/masthead/Masthead.tsx'
import { Review } from './features/review/Review.tsx'
import { useComparison } from './state/useComparison.ts'
import { useScenario } from './state/useScenario.ts'
import { Announcer } from './ui/announcer.tsx'
import { ErrorBoundary } from './ui/ErrorBoundary.tsx'
import { RevealRuleContext } from './ui/RuleLink.tsx'

// Printing and image capture need the sheet. Most visits do not.
const Sheet = lazy(() => import('./features/sheet/Sheet.tsx'))

export const wantsSheet = (search: string) => new URLSearchParams(search).get('view') === 'sheet'

export function App({ sheet = false }: { sheet?: boolean }) {
  return (
    <ErrorBoundary name="The page">
      {sheet ? (
        <Suspense>
          <Sheet />
        </Suspense>
      ) : (
        <Announcer>
          <Page />
        </Announcer>
      )}
    </ErrorBoundary>
  )
}

function Page() {
  const scenario = useScenario()
  const [comparison, dispatchComparison, revealRule] = useComparison()
  const bench = useRef<HTMLDivElement>(null)

  /** Loads a run into the lab and moves there, for the eye and for the keyboard. */
  const openInLab = (example: Example) => {
    scenario.load(example)
    bench.current?.scrollIntoView({ block: 'start' })
    bench.current?.focus({ preventScroll: true })
  }

  return (
    <RevealRuleContext value={revealRule}>
      <a className="skip" href="#main">
        Skip to the content
      </a>
      <Masthead />
      <main id="main" tabIndex={-1}>
        <ErrorBoundary name="The scenario lab">
          <Lab scenario={scenario} bench={bench} />
          <Cases current={scenario.outcome?.example ?? null} onLoad={openInLab} />
        </ErrorBoundary>
        <ErrorBoundary name="The comparison">
          <Compare comparison={comparison} dispatch={dispatchComparison} />
        </ErrorBoundary>
        <ErrorBoundary name="The review workspace">
          <Review />
        </ErrorBoundary>
        <Closing />
      </main>
    </RevealRuleContext>
  )
}
