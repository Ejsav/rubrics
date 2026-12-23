/** The page in reading order. Each id is also the section's anchor. */
export const STEPS = ['lab', 'compare', 'review', 'agreement', 'learned'] as const
export type StepId = (typeof STEPS)[number]
