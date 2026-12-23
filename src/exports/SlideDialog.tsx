import { useEffect, useRef, useState } from 'react'
import { announce } from '../domain/explain.ts'
import type { Outcome } from '../state/useScenario.ts'
import { Button } from '../ui/Button.tsx'
import { Dialog } from '../ui/Dialog.tsx'
import { Segmented } from '../ui/Segmented.tsx'
import { download } from './download.ts'
import { drawSlide, loadSlideFonts, renderSlide, SLIDE_FORMATS, slideName } from './slide.ts'
import styles from './SlideDialog.module.css'

type FormatId = (typeof SLIDE_FORMATS)[number]['id']

/** Loaded only when someone asks for a slide. The preview and the file come from the same drawing code. */
export default function SlideDialog({ outcome, onClose }: { outcome: Outcome; onClose: () => void }) {
  const [id, setId] = useState<FormatId>('wide')
  const [state, setState] = useState<'idle' | 'working' | 'failed'>('idle')
  const preview = useRef<HTMLCanvasElement>(null)
  const format = SLIDE_FORMATS.find((item) => item.id === id) ?? SLIDE_FORMATS[0]

  useEffect(() => {
    let current = true
    const paint = () => {
      const canvas = preview.current
      const ctx = canvas?.getContext('2d')
      if (!current || !canvas || !ctx) return
      const width = Math.round(canvas.clientWidth * Math.min(window.devicePixelRatio, 2))
      canvas.width = width
      canvas.height = Math.round((width * format.height) / format.width)
      drawSlide(ctx, canvas, outcome)
    }
    // Without the web fonts the slide still draws, in a fallback face.
    loadSlideFonts().then(paint, paint)
    window.addEventListener('resize', paint)
    return () => {
      current = false
      window.removeEventListener('resize', paint)
    }
  }, [format, outcome])

  async function save() {
    setState('working')
    try {
      await loadSlideFonts()
      download(slideName(outcome.example, format), await renderSlide(outcome, format))
      setState('idle')
    } catch {
      setState('failed')
    }
  }

  return (
    <Dialog title="Export this result as a slide" onClose={onClose} width="58rem">
      <canvas
        ref={preview}
        className={styles.preview}
        style={{ aspectRatio: `${format.width} / ${format.height}` }}
        role="img"
        aria-label={`Slide preview. ${announce(outcome.result, outcome.findings)}`}
      />
      <div className={styles.controls}>
        <Segmented
          legend="Slide size"
          options={SLIDE_FORMATS.map(({ id: value, name }) => ({ value, label: name }))}
          value={id}
          onChange={setId}
        />
        <p className="figures">
          {format.width} × {format.height}
        </p>
        <div className={styles.actions}>
          <Button look="solid" disabled={state === 'working'} onClick={() => void save()}>
            {state === 'working' ? 'Drawing…' : 'Download PNG'}
          </Button>
          <Button onClick={onClose}>Close</Button>
        </div>
      </div>
      {state === 'failed' && (
        <p role="alert" className={styles.error}>
          This browser could not create the image. Try a smaller size.
        </p>
      )}
    </Dialog>
  )
}
