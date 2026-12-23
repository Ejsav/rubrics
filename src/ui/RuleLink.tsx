import { type AnchorHTMLAttributes, createContext, useContext } from 'react'
import type { RuleId } from '../domain/rubric.ts'

/** Opens a comparison row, even when a filter or view is hiding it. */
export const RevealRuleContext = createContext<(id: RuleId) => void>(() => undefined)

export const ruleAnchor = (id: string) => `rule-${id}`

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'id' | 'onClick'> & { id: RuleId }

export function RuleLink({ id, children, ...rest }: Props) {
  const reveal = useContext(RevealRuleContext)
  return (
    <a
      {...rest}
      href={`#${ruleAnchor(id)}`}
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
