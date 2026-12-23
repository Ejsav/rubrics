import { Component, type ReactNode } from 'react'
import type { Catalog } from '../i18n/en.ts'
import { useText } from '../i18n/language.tsx'
import { Button } from './Button.tsx'
import styles from './ErrorBoundary.module.css'

type Part = keyof Catalog['broken']['parts']
type Props = { /** What to name in the message if it stops working. */ part: Part; children: ReactNode }

/** Contains a crash, or a chunk that failed to download, to one part of the page. */
export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  override state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  override render() {
    return this.state.failed ? <Failure part={this.props.part} /> : this.props.children
  }
}

function Failure({ part }: { part: Part }) {
  const { broken } = useText()
  return (
    <div role="alert" className={styles.failure}>
      <p>
        <b>{broken.parts[part]}</b> <span>{broken.text}</span>
      </p>
      <Button onClick={() => window.location.reload()}>{broken.reload}</Button>
    </div>
  )
}
