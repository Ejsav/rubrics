import { createContext, type ReactNode, useContext } from 'react'

/** Opens a comparison row, even when a filter or view is hiding it. */
export const RevealRuleContext = createContext<(id: string) => void>(() => undefined)

export const ruleAnchor = (id: string) => `rule-${id}`

export function RuleLink({ id, children, className }: { id: string; children: ReactNode; className?: string | undefined }) {
  const reveal = useContext(RevealRuleContext)
  return (
    <a
      href={`#${ruleAnchor(id)}`}
      className={className}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
        event.preventDefault()
        reveal(id)
      }}
    >
      {children}
    </a>
  )
}
