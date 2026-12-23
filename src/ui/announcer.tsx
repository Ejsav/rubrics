import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react'

const AnnounceContext = createContext<(message: string) => void>(() => undefined)

/** Sends a message to the page's one live region. Rapid updates collapse into the last one. */
export const useAnnounce = () => useContext(AnnounceContext)

export function Announcer({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState('')
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const announce = useCallback((next: string) => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setMessage(next), 400)
  }, [])
  useEffect(() => () => clearTimeout(timer.current), [])

  return (
    <AnnounceContext value={announce}>
      {children}
      <div role="status" className="sr-only">
        {message}
      </div>
    </AnnounceContext>
  )
}
