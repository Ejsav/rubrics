import { useEffect, useRef, useState } from 'react'
import { useLanguage } from '../i18n/language.tsx'
import type { Outcome } from '../state/useScenario.ts'
import { Button } from '../ui/Button.tsx'
import { Dialog } from '../ui/Dialog.tsx'
import { Segmented } from '../ui/Segmented.tsx'
import { download } from './download.ts'
import { drawSlide, loadSlideFonts, renderSlide, SLIDE_FORMATS, type SlideFormat, slideName } from './slide.ts'
import styles from './SlideDialog.module.css'

type Props = {
  outcome: Outcome
  /** The result in one sentence, for people who cannot see the picture. */
  summary: string
  onClose: () => void
}

/** Loaded only when someone asks for a slide. The preview and the file come from the same drawing code. */
export default function SlideDialog({ outcome, summary, onClose }: Props) {
  const { locale, text } = useLanguage()
  const { slide } = text
  const [id, setId] = useState<SlideFormat['id']>('wide')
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
      drawSlide(ctx, canvas, outcome, text)
    }
    // Without the web fonts the slide still draws, in a fallback face.
    loadSlideFonts(text).then(paint, paint)
    window.addEventListener('resize', paint)
    return () => {
      current = false
      window.removeEventListener('resize', paint)
    }
  }, [format, outcome, text])

  async function save() {
    setState('working')
    try {
      await loadSlideFonts(text)
      download(slideName(outcome.example, format, locale), await renderSlide(outcome, format, text))
      setState('idle')
    } catch {
      setState('failed')
    }
  }

  return (
    <Dialog title={slide.title} onClose={onClose} width="58rem">
      <canvas
        ref={preview}
        className={styles.preview}
        style={{ aspectRatio: `${format.width} / ${format.height}` }}
        role="img"
        aria-label={slide.preview(summary)}
      />
      <div className={styles.controls}>
        <Segmented
          legend={slide.size}
          options={SLIDE_FORMATS.map(({ id: value }) => ({ value, label: slide.formats[value] }))}
          value={id}
          onChange={setId}
        />
        <p className="figures">{`${format.width} × ${format.height}`}</p>
        <div className={styles.actions}>
          <Button look="solid" disabled={state === 'working'} onClick={() => void save()}>
            {state === 'working' ? slide.drawing : slide.save}
          </Button>
          <Button onClick={onClose}>{slide.close}</Button>
        </div>
      </div>
      {state === 'failed' && (
        <p role="alert" className={styles.error}>
          {slide.failed}
        </p>
      )}
    </Dialog>
  )
}
