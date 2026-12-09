import type { Major } from '../data/types'
import { nearlyStarts, plain, wordsOf } from './words'

/** Every name a major can be found by: its everyday name, other common words, and the federal names. */
const namesOf = (major: Major): string[] => [major.name, ...major.also, ...major.codes.map(([, name]) => name)]

/**
 * The majors that match what was typed. Every typed word must start a word in one of
 * the major's names. When nothing matches, a typing mistake in a word is allowed.
 * Majors that more schools show pay for come first.
 */
export function findMajors(majors: readonly Major[], typed: string): Major[] {
  const words = wordsOf(typed)
  const telling = words.filter((word) => !['and', 'of', 'in', 'the'].includes(word))
  const asked = telling.length > 0 ? telling : words
  const bySize = majors.toSorted((a, b) => b.with_pay - a.with_pay || a.name.localeCompare(b.name))
  if (asked.length === 0) return bySize
  const match = (starts: (word: string, typed: string) => boolean): Major[] =>
    bySize.filter((major) => {
      const own = wordsOf(namesOf(major).join(' '))
      return asked.every((part) => own.some((word) => starts(word, part)))
    })
  let found = match((word, part) => word.startsWith(part))
  if (found.length === 0) found = match(nearlyStarts)
  // A name typed in full goes first, whatever its size: the major's own, then other words for it.
  const whole = plain(typed).trim()
  const rank = (major: Major): number => (plain(major.name) === whole ? 0 : major.also.some((name) => plain(name) === whole) ? 1 : 2)
  return found.toSorted((a, b) => rank(a) - rank(b))
}

/** A name cut into parts, where every second part is the start of a word that was typed. */
export function boldParts(name: string, typed: string): string[] {
  const asked = wordsOf(typed).toSorted((a, b) => b.length - a.length)
  const parts: string[] = []
  let from = 0
  for (const word of name.matchAll(/[\p{L}\p{N}]+/gu)) {
    const hit = asked.find((part) => plain(word[0]).startsWith(part))
    if (!hit) continue
    parts.push(name.slice(from, word.index), word[0].slice(0, hit.length))
    from = word.index + hit.length
  }
  parts.push(name.slice(from))
  return parts
}
