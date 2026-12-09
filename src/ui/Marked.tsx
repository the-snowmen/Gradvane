import { Fragment } from 'react'

import { boldParts } from '../lib/majorSearch'

/** A name with the parts that were typed in bold. */
export function Marked({ text, typed }: { text: string; typed: string }) {
  return boldParts(text, typed).map((part, i) => (i % 2 === 1 ? <mark key={i}>{part}</mark> : <Fragment key={i}>{part}</Fragment>))
}
