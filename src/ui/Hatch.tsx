import { useId } from 'react'

type Props = { color: string; ground?: string; angle?: 45 | 135; gap?: number; className?: string | undefined }

/** Diagonal stripes that fill their positioned parent. Marks a conflict without relying on color alone. */
export function Hatch({ color, ground = 'transparent', angle = 45, gap = 8, className }: Props) {
  const id = useId()
  return (
    <svg className={className} width="100%" height="100%" aria-hidden="true" focusable="false">
      <pattern id={id} width={gap} height={gap} patternUnits="userSpaceOnUse" patternTransform={`rotate(${angle})`}>
        <rect width={gap} height={gap} fill={ground} />
        <rect width={gap * 0.42} height={gap} fill={color} />
      </pattern>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  )
}
