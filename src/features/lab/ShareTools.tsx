import { lazy, Suspense, useEffect, useId, useRef, useState } from 'react'
import { useText } from '../../i18n/language.tsx'
import { shareUrl } from '../../state/shareLink.ts'
import type { Outcome, ScenarioControls } from '../../state/useScenario.ts'
import { useAnnounce } from '../../ui/announcer.tsx'
import { Button } from '../../ui/Button.tsx'
import styles from './ShareTools.module.css'
import { spokenResult } from './spokenResult.ts'

const SlideDialog = lazy(() => import('../../exports/SlideDialog.tsx'))

export function ShareTools({ scenario }: { scenario: ScenarioControls }) {
  const { outcome, isStart, restore } = scenario
  const text = useText()
  const { lab } = text
  const [exporting, setExporting] = useState(false)
  return (
    <div className={styles.tools}>
      <CopyLink key={outcome ? JSON.stringify(outcome.example) : 'invalid'} outcome={outcome} />
      <Button disabled={!outcome} onClick={() => setExporting(true)}>
        {lab.slide}
      </Button>
      <Button onClick={restore} disabled={isStart}>
        {lab.restore}
      </Button>
      {exporting && outcome && (
        <Suspense>
          <SlideDialog outcome={outcome} summary={spokenResult(outcome, text)} onClose={() => setExporting(false)} />
        </Suspense>
      )}
    </div>
  )
}

/** Remounted for every scenario, so "Link copied" can never describe an older link. */
function CopyLink({ outcome }: { outcome: Outcome | null }) {
  const [state, setState] = useState<'idle' | 'copied' | 'manual'>('idle')
  const field = useRef<HTMLInputElement>(null)
  const id = useId()
  const announce = useAnnounce()
  const { lab } = useText()

  useEffect(() => {
    if (state === 'manual') field.current?.select()
    if (state !== 'copied') return
    const timer = setTimeout(() => setState('idle'), 2500)
    return () => clearTimeout(timer)
  }, [state])

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url)
      setState('copied')
      announce(lab.copiedNote)
    } catch {
      // No clipboard access: show the link so it can be copied by hand.
      setState('manual')
    }
  }

  return (
    <>
      <Button disabled={!outcome} onClick={() => outcome && void copy(shareUrl(outcome.example, window.location))}>
        {state === 'copied' ? lab.copied : lab.copy}
      </Button>
      {state === 'manual' && outcome && (
        <div className={styles.manual}>
          <label htmlFor={id}>{lab.copyByHand}</label>
          <input
            ref={field}
            id={id}
            readOnly
            value={shareUrl(outcome.example, window.location)}
            onFocus={(event) => event.target.select()}
          />
        </div>
      )}
    </>
  )
}
