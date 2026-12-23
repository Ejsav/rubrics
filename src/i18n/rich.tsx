import { Fragment, type ReactNode } from 'react'

/**
 * Draws marked words inside a sentence: rich('Press <kbd>1</kbd>', { kbd: … }).
 * The marks travel with the translation, because word order changes from language to language.
 *
 * The plain words get an element of their own too, as all text on this site does when it is not alone.
 * A browser's own translator replaces loose text behind React's back, and React then fails to update it.
 */
export function rich(text: string, marks: Record<string, (words: string) => ReactNode>): ReactNode[] {
  return text.split(/(<\w+>.*?<\/\w+>)/).map((part, i) => {
    const [, tag = '', words = ''] = /^<(\w+)>(.*)<\/\1>$/.exec(part) ?? []
    return <Fragment key={i}>{marks[tag]?.(words) ?? (part && <span>{part}</span>)}</Fragment>
  })
}

/** The most common case: one part of the sentence stands out. */
export const bold = (text: string) => rich(text, { b: (words) => <b>{words}</b> })

/**
 * Wraps each sentence, so a style can give it a line of its own. A sentence ends at a full stop and an
 * ordinary space. The space inside "8:45 a. m." is a no-break one, and Chinese puts no space at all.
 */
export const bySentence = (text: string) =>
  text.split(/(?<=[.।] |。)/).map((sentence) => <span key={sentence}>{sentence}</span>)

/** The same sentence without its marks, for places that can only hold plain text. */
export const unmarked = (text: string) => text.replace(/<\/?\w+>/g, '')
