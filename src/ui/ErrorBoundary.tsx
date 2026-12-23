import { Component, type ReactNode } from 'react'
import { Button } from './Button.tsx'
import styles from './ErrorBoundary.module.css'

type Props = { /** What stopped working, such as "The comparison". */ name: string; children: ReactNode }

/** Contains a crash, or a chunk that failed to download, to one part of the page. */
export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  override state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  override render() {
    if (!this.state.failed) return this.props.children
    return (
      <div role="alert" className={styles.failure}>
        <p>
          <b>{this.props.name} stopped working.</b> Reloading usually fixes it. The rest of the page still works, so download any
          review you want to keep first.
        </p>
        <Button onClick={() => window.location.reload()}>Reload the page</Button>
      </div>
    )
  }
}
