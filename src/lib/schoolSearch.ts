// Finding a school by its name or town, or a state by its name, in the field over the list.

import type { School } from '../data/types'
import { shortName } from './programs'
import { AWAY } from './wording'
import { nearlyStarts, plain, wordsOf } from './words'

export interface StateFound {
  code: string
  name: string
}

/** More than this is scrolling, not choosing. */
const MOST = 30

/** Every typed word starts a word of the text. */
const fits = (text: string, typed: readonly string[], starts: (word: string, part: string) => boolean): boolean => {
  const own = wordsOf(text)
  return typed.every((part) => own.some((word) => starts(word, part)))
}

/** The states, DC and places beyond them whose name starts like what was typed, or whose code it is. */
export function findStates(states: Readonly<Record<string, { name: string }>>, typed: string): StateFound[] {
  const words = wordsOf(typed)
  if (words.length === 0) return []
  const all = [
    ...Object.entries(states).map(([code, { name }]) => ({ code, name })),
    ...Object.entries(AWAY)
      .filter(([code]) => !(code in states))
      .map(([code, name]) => ({ code, name: name.replace(/^the /, '') })),
  ]
  const code = plain(typed).trim()
  return all.filter((state) => state.code.toLowerCase() === code || fits(state.name, words, (word, part) => word.startsWith(part))).toSorted((a, b) => a.name.localeCompare(b.name))
}

/**
 * The schools whose name or town has every typed word. Schools named so come before those
 * in a town of that name; then those with pay for the major, highest first; then those that
 * teach it; then the rest. `payOf` gives a school's pay 4 years out, null for none, or
 * undefined when the major's list does not have the school.
 */
export function findSchools(schools: Iterable<School>, typed: string, payOf: (id: string) => number | null | undefined): School[] {
  const words = wordsOf(typed).filter((word) => !['of', 'the', 'and', 'at'].includes(word))
  if (words.length === 0 || plain(typed).trim().length < 2) return []
  const list = [...schools]
  const named = (school: School): string => `${school.name} ${shortName(school.name)}`
  const search = (starts: (word: string, part: string) => boolean) =>
    list.flatMap((school) => (fits(named(school), words, starts) ? [{ school, name: true }] : fits(`${named(school)} ${school.city}`, words, starts) ? [{ school, name: false }] : []))
  let found = search((word, part) => word.startsWith(part))
  if (found.length === 0) found = search(nearlyStarts)
  const rank = (pay: number | null | undefined): number => (pay === undefined ? 2 : pay === null ? 1 : 0)
  return found
    .map((one) => ({ ...one, pay: payOf(one.school.id) }))
    .toSorted((a, b) => Number(b.name) - Number(a.name) || rank(a.pay) - rank(b.pay) || (b.pay ?? 0) - (a.pay ?? 0) || shortName(a.school.name).localeCompare(shortName(b.school.name)))
    .slice(0, MOST)
    .map(({ school }) => school)
}
