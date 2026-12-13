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

// Common names that differ from both the official name and the school's web address.
const ALSO: Record<string, string[]> = {
  '110635': ['UC Berkeley', 'Cal', 'UCB'],
  '139755': ['Georgia Tech', 'GT'],
  '145637': ['UIUC', 'U of I'],
  '151351': ['IU Bloomington'],
  '166629': ['UMass Amherst'],
  '170976': ['UMich', 'U of M'],
  '199120': ['UNC Chapel Hill'],
  '204796': ['Ohio State', 'OSU'],
  '214777': ['Penn State', 'PSU'],
  '215062': ['Penn'],
  '228778': ['UT Austin'],
  '233921': ['Virginia Tech'],
  '236948': ['UW', 'UW Seattle'],
  '240444': ['UW', 'UW Madison', 'UWMadison'],
}

function schoolTerms(school: School) {
  const name = wordsOf(school.name)
  const short = wordsOf(shortName(school.name))
  const named = [...new Set([...name, ...short])]
  const also = [...(ALSO[school.id] ?? [])]
  if (school.name.startsWith('University of California-')) also.push(school.name.replace('University of California-', 'UC '))
  return {
    official: name.join(' '),
    short: short.join(' '),
    also: also.map((alias) => wordsOf(alias).join(' ')),
    named,
    local: [...named, ...wordsOf(school.city)],
  }
}

const terms = new WeakMap<School, ReturnType<typeof schoolTerms>>()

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
 * Exact names and abbreviations beat word prefixes and town matches, even when the
 * requested school lacks the current major. Within a group, prefer reported pay, then
 * schools teaching this major. `payOf` gives a school’s reported pay, null for none, or
 * undefined when the major's list does not have the school.
 */
export function findSchools(schools: Iterable<School>, typed: string, payOf: (id: string) => number | null | undefined): School[] {
  const parts = wordsOf(typed)
  const whole = parts.join(' ')
  const compact = parts.join('')
  const words = parts.filter((word) => !['of', 'the', 'and', 'at'].includes(word))
  if (words.length === 0 || plain(typed).trim().length < 2) return []
  const list = [...schools]
  const search = (starts: (word: string, part: string) => boolean) => {
    const matches = (own: string[]) => words.every((part) => own.some((word) => starts(word, part)))
    return list.flatMap((school) => {
      const entry = terms.get(school) ?? schoolTerms(school)
      terms.set(school, entry)
      if (whole === entry.official) return [{ school, score: 0 }]
      if (whole === entry.short || entry.also.includes(whole)) return [{ school, score: 1 }]
      if (compact === school.alias) return [{ school, score: 2 }]
      if (matches(entry.named)) return [{ school, score: 3 }]
      return matches(entry.local) ? [{ school, score: 4 }] : []
    })
  }
  let found = search((word, part) => word.startsWith(part))
  if (found.length === 0) found = search(nearlyStarts)
  const rank = (pay: number | null | undefined): number => (pay === undefined ? 2 : pay === null ? 1 : 0)
  return found
    .map((one) => ({ ...one, pay: payOf(one.school.id) }))
    .toSorted((a, b) => a.score - b.score || rank(a.pay) - rank(b.pay) || (b.pay ?? 0) - (a.pay ?? 0) || shortName(a.school.name).localeCompare(shortName(b.school.name)))
    .slice(0, MOST)
    .map(({ school }) => school)
}
