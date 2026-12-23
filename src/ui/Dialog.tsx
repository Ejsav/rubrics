import { type ReactNode, useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import styles from './Dialog.module.css'

type Props = {
  title: string
  onClose: () => void
  children: ReactNode
  width?: string
}

/**
 * Native modal dialog. The browser handles focus trapping, Escape and returning focus.
 * It lives on the body, so it never picks up the dark styles of the section that opened it.
 */
export function Dialog({ title, onClose, children, width }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const heading = useId()

  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  return createPortal(
    // The click handler only closes on the backdrop. Escape is the keyboard route.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <dialog
      ref={ref}
      className={styles.dialog}
      style={width ? { ['--dialog-width' as string]: width } : undefined}
      aria-labelledby={heading}
      onClose={(event) => {
        // StrictMode closes and reopens the dialog while mounting. Only one that stayed closed counts.
        if (!event.currentTarget.open) onClose()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className={styles.body}>
        <h2 id={heading} className={styles.title}>
          {title}
        </h2>
        {children}
      </div>
    </dialog>,
    document.body,
  )
}
