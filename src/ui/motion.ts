import { type RefCallback, useCallback } from 'react'

/** True when someone has asked their device for less motion. */
export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Plays an element's CSS animations the first time it scrolls into view, by setting data-play.
 *
 * Nothing is hidden before that, so the page is complete without scripts and in a printout.
 * With `at`, the element gets ready as its first pixel appears and plays once that share is visible.
 */
export function usePlay<T extends Element>(at = 0): RefCallback<T> {
  return useCallback(
    (element: T | null) => {
      if (!element || calm() || !('IntersectionObserver' in window)) return
      let first = true
      const observer = new IntersectionObserver(
        ([entry]) => {
          if (!entry) return
          const { isIntersecting, intersectionRatio } = entry
          // Already on screen when the page opened: leave it alone.
          if (first && isIntersecting) {
            observer.disconnect()
            return
          }
          first = false
          if (!isIntersecting) return
          const ready = at > 0 && intersectionRatio < at
          element.setAttribute('data-play', ready ? 'ready' : 'on')
          if (!ready) observer.disconnect()
        },
        { threshold: at > 0 ? [0, at] : 0 },
      )
      observer.observe(element)
      return () => observer.disconnect()
    },
    [at],
  )
}
