import { useEffect, useRef, useState } from 'react'

const REDUCED = '(prefers-reduced-motion: reduce)'
const easeOut = (t: number) => 1 - (1 - t) ** 3

/** Counts from the last shown number to the new one. Jumps straight there when motion is reduced. */
export function useTween(target: number, duration = 420): number {
  const [value, setValue] = useState(target)
  const shown = useRef(target)

  useEffect(() => {
    const from = shown.current
    if (from === target) return
    const length = window.matchMedia(REDUCED).matches ? 0 : duration
    const began = performance.now()
    let frame = requestAnimationFrame(function tick(now) {
      const progress = length ? Math.min(1, Math.max(0, (now - began) / length)) : 1
      shown.current = progress === 1 ? target : from + (target - from) * easeOut(progress)
      setValue(shown.current)
      if (progress < 1) frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [target, duration])

  return value
}
