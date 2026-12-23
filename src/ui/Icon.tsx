import type { RuleId } from '../domain/rubric.ts'

/** One drawing per rule, so the list can be followed without reading. All on a 24 unit grid. */
const RULE_SHAPES: Record<RuleId, string> = {
  // A calendar with four marks
  '01': 'M4 6h16v14H4z M4 10.5h16 M8 3.5V7 M16 3.5V7 M7.6 15.3h.01 M10.55 15.3h.01 M13.5 15.3h.01 M16.45 15.3h.01',
  // A finish flag
  '02': 'M6 21V3.5 M6 4.5h12.5l-3 4 3 4H6',
  // Steps that start low
  '03': 'M3.5 20.5v-4H9v-5h5.5v-5H20 M20 6.5v14H3.5',
  // A runner
  '04': 'M14.9 4.6h.01 M6.5 10.6l3.6-2.8 4 1.4-2.7 4.6 3.5 2.6-1 4.6 M11.4 13.8l-2.2 3.4-4.7.6 M14.1 9.2l1.9 2.5 3.5-.4',
  // Pause
  '05': 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z M9.7 9v6 M14.3 9v6',
  // A tree
  '06': 'M12 21v-9 M12 15.5a5.8 5.8 0 0 1-5.8-5.8A5.9 5.9 0 0 1 12 3.5a5.9 5.9 0 0 1 5.8 6.2 5.8 5.8 0 0 1-5.8 5.8z M12 13l2.6-2.6',
  // A map pin
  '07': 'M12 21s-6.7-5.9-6.7-11.2a6.7 6.7 0 0 1 13.4 0C18.7 15.1 12 21 12 21z M12 7.6a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6z',
  // A clock
  '08': 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z M12 7.4V12l3.1 2',
  // A briefcase
  '09': 'M3.5 8h17v11.5h-17z M8.8 8V4.8h6.4V8 M3.5 13h17 M12 12v2',
  // A dumbbell
  '10': 'M3.5 9.8v4.4 M6.7 6.8v10.4 M17.3 6.8v10.4 M20.5 9.8v4.4 M6.7 12h10.6',
  // A table
  '11': 'M4 4.5h16v15H4z M4 9.5h16 M4 14.5h16 M10 4.5v15',
  // A spreadsheet file
  '12': 'M6 3.5h8l4.5 4.5v12.5H6z M14 3.5V8h4.5 M9.7 12l5 5.3 M14.7 12l-5 5.3',
  // A moon
  '13': 'M19.7 14.3A8.3 8.3 0 0 1 9.7 4.3a8.3 8.3 0 1 0 10 10z',
  // An hourglass
  '14': 'M6.5 3.5h11 M6.5 20.5h11 M8 3.5c0 4.8 8 5.3 8 8.5s-8 3.7-8 8.5 M16 3.5c0 4.8-8 5.3-8 8.5s8 3.7 8 8.5',
}

const SHAPES = {
  globe:
    'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z M3.5 12h17 M12 3.5c2.4 2.3 3.6 5.1 3.6 8.5s-1.2 6.2-3.6 8.5c-2.4-2.3-3.6-5.1-3.6-8.5s1.2-6.2 3.6-8.5z',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  cross: 'M6.5 6.5l11 11 M17.5 6.5l-11 11',
  plus: 'M4 12h16 M12 4v16',
  minus: 'M4 12h16',
  bars: 'M4 7h9 M16 7h4 M4 12h5 M12 12h8 M4 17h12 M19 17h1',
  week: 'M4 6h16v14H4z M4 10.5h16 M8 3.5V7 M16 3.5V7 M8 15.3h8',
  lens: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13z M15.3 15.3L20.5 20.5',
  book: 'M12 6.5C10 5 7.5 4.5 4 4.5v14c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2v-14c-3.5 0-6 .5-8 2z M12 6.5v14',
} as const

type Props = { name: RuleId | keyof typeof SHAPES; size?: number; className?: string | undefined }

/** Always decorative. The word it goes with is next to it. */
export function Icon({ name, size = 24, className }: Props) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={name in SHAPES ? SHAPES[name as keyof typeof SHAPES] : RULE_SHAPES[name as RuleId]} />
    </svg>
  )
}
