import { lazy, Suspense, useEffect, useId, useRef, useState } from 'react'
import { shareUrl } from '../../state/shareLink.ts'
import type { Outcome, ScenarioControls } from '../../state/useScenario.ts'
import { useAnnounce } from '../../ui/announcer.tsx'
import { Button } from '../../ui/Button.tsx'
import styles from './ShareTools.module.css'

const SlideDialog = lazy(() => import('../../exports/SlideDialog.tsx'))

export function ShareTools({ scenario }: { scenario: ScenarioControls }) {
  const { outcome, isStart, restore } = scenario
  const [exporting, setExporting] = useState(false)
  return (
    <div className={styles.tools}>
      <Button onClick={restore} disabled={isStart}>
        Restore example
      </Button>
      <CopyLink key={outcome ? JSON.stringify(outcome.example) : 'invalid'} outcome={outcome} />
      <Button disabled={!outcome} onClick={() => setExporting(true)}>
        Export slide
      </Button>
      {exporting && outcome && (
        <Suspense>
          <SlideDialog outcome={outcome} onClose={() => setExporting(false)} />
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
      announce('Link copied. It holds the day, start time, length and early 5K setting.')
    } catch {
      // No clipboard access: show the link so it can be copied by hand.
      setState('manual')
    }
  }

  return (
    <>
      <Button disabled={!outcome} onClick={() => outcome && void copy(shareUrl(outcome.example, window.location))}>
        {state === 'copied' ? 'Link copied' : 'Copy link'}
      </Button>
      {state === 'manual' && outcome && (
        <div className={styles.manual}>
          <label htmlFor={id}>Copying is blocked in this browser. Copy the link from here:</label>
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
