import { type ReactNode, useEffect } from 'react'
import styles from './Closer.module.css'
import { Icon } from './Icon.tsx'

type Props = { id: string; icon: 'bars' | 'week' | 'lens' | 'book'; title: string; line: string; children: ReactNode }

/** Opens the row and lets the browser scroll to it. Works on a second visit to the same link too. */
export function openCloser(id: string) {
  const row = document.getElementById(id)
  if (row instanceof HTMLDetailsElement) row.open = true
}

/** One line that says what is inside. The detail opens in place, and does so without scripts as well. */
export function Closer({ id, icon, title, line, children }: Props) {
  useEffect(() => {
    const follow = () => {
      if (window.location.hash === `#${id}`) openCloser(id)
    }
    follow()
    window.addEventListener('hashchange', follow)
    return () => window.removeEventListener('hashchange', follow)
  }, [id])

  return (
    <details id={id} className={styles.row}>
      <summary>
        <Icon name={icon} size={28} className={styles.icon} />
        <span className={styles.words}>
          <h3>{title}</h3>
          <span>{line}</span>
        </span>
        <span className={styles.sign} />
      </summary>
      <div className={styles.inside}>{children}</div>
    </details>
  )
}
