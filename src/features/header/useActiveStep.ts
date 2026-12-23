import { useEffect, useState } from 'react'
import { type StepId, STEPS } from '../../ui/steps.ts'

/** The step crossing a line a third of the way down the window. */
export function useActiveStep(): StepId {
  const [active, setActive] = useState<StepId>('lab')
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const step = STEPS.find((id) => id === entry.target.id)
          if (step && entry.isIntersecting) setActive(step)
        }
      },
      { rootMargin: '-33% 0px -66% 0px' },
    )
    for (const id of STEPS) {
      const section = document.getElementById(id)
      if (section) observer.observe(section)
    }
    return () => observer.disconnect()
  }, [])
  return active
}
