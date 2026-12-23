const UNIT = /(\d) (AM|PM|km|min\b)/g
const NUMBERED = /\b([Ww]eek|[Rr]ule) (\d)/g

/** Keeps a number and the word it belongs to on the same line: "9 AM", "5 km", "week 4". */
export const tie = (text: string): string => text.replace(UNIT, '$1\u00A0$2').replace(NUMBERED, '$1\u00A0$2')
