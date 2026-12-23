import { lazy, Suspense, useRef } from 'react'
import type { Example } from './domain/scenario.ts'
import { Agreement } from './features/agreement/Agreement.tsx'
import { Closing, Footer } from './features/closing/Closing.tsx'
import { Compare } from './features/compare/Compare.tsx'
import { Header } from './features/header/Header.tsx'
import { Lab } from './features/lab/Lab.tsx'
import { Review } from './features/review/Review.tsx'
import type { Catalog } from './i18n/en.ts'
import { LanguageProvider, useText } from './i18n/language.tsx'
import type { Locale } from './i18n/locale.ts'
import { useComparison } from './state/useComparison.ts'
import { useReviews } from './state/useReviews.ts'
import { useScenario } from './state/useScenario.ts'
import { Announcer } from './ui/announcer.tsx'
import { ErrorBoundary } from './ui/ErrorBoundary.tsx'
import { RevealRuleContext } from './ui/RuleLink.tsx'

// Printing and image capture need the sheet. Most visits do not.
const Sheet = lazy(() => import('./features/sheet/Sheet.tsx'))

export const wantsSheet = (search: string) => new URLSearchParams(search).get('view') === 'sheet'

type Props = { locale: Locale; text: Catalog; sheet?: boolean }

export function App({ locale, text, sheet = false }: Props) {
  return (
    <LanguageProvider locale={locale} text={text}>
      <ErrorBoundary part="page">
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
    </LanguageProvider>
  )
}

function Page() {
  const { header } = useText()
  const scenario = useScenario()
  const [comparison, dispatchComparison, revealRule] = useComparison()
  const reviews = useReviews()
  const bench = useRef<HTMLDivElement>(null)

  /** Loads a run into the bench and moves there, for the eye and for the keyboard. */
  const openInLab = (example: Example) => {
    scenario.load(example)
    bench.current?.scrollIntoView({ block: 'start' })
    bench.current?.focus({ preventScroll: true })
  }

  return (
    <RevealRuleContext value={revealRule}>
      <a className="skip" href="#main">
        {header.skip}
      </a>
      <Header />
      <main id="main" tabIndex={-1}>
        <ErrorBoundary part="lab">
          <Lab scenario={scenario} bench={bench} onOpen={openInLab} />
        </ErrorBoundary>
        <ErrorBoundary part="compare">
          <Compare comparison={comparison} dispatch={dispatchComparison} />
        </ErrorBoundary>
        <ErrorBoundary part="review">
          <Review {...reviews} />
        </ErrorBoundary>
        <ErrorBoundary part="agreement">
          <Agreement reviews={reviews.reviews} />
        </ErrorBoundary>
        <Closing />
      </main>
      <Footer />
    </RevealRuleContext>
  )
}
