// The schools that teach a major: which are near, in what order, and which are in the admission view.

import type { Pay, Place, Program, School } from '../data/types'
import { milesBetween } from './geo'

export const DISTANCE = { low: 25, high: 300, step: 25 } as const
/** With fewer schools than this showing pay, the list offers a longer distance. */
export const FEW = 5

export interface Near extends Program {
  miles: number
}

export function programsOf(pay: readonly Pay[], schools: ReadonlyMap<string, School>): Program[] {
  return pay.flatMap(({ school, ...figures }) => {
    const found = schools.get(school)
    return found ? [{ ...found, ...figures }] : []
  })
}

/** Every school with its distance from a place. */
export const measured = (programs: readonly Program[], place: Place): Near[] => programs.map((program) => ({ ...program, miles: milesBetween(place, program) }))

/** The schools within a distance: highest pay first, then the ones that show none, nearest first. */
export const within = (programs: readonly Near[], miles: number): Near[] =>
  programs
    .filter((program) => program.miles <= miles)
    .toSorted((a, b) => Number(a.year4 === null) - Number(b.year4 === null) || (b.year4 ?? 0) - (a.year4 ?? 0) || a.miles - b.miles)

export const withPay = (programs: readonly Near[]): number => programs.filter((program) => program.year4 !== null).length

/**
 * A longer distance worth going to, when few schools show pay: the shortest one with
 * enough of them, or else the longest if it has more than now. Null when there is none.
 */
export function longerDistance(programs: readonly Near[], miles: number): { miles: number; schools: number } | null {
  const now = withPay(within(programs, miles))
  if (now >= FEW) return null
  for (let next = miles + DISTANCE.step; next <= DISTANCE.high; next += DISTANCE.step) {
    const schools = withPay(within(programs, next))
    if (schools >= FEW) return { miles: next, schools }
  }
  const most = withPay(within(programs, DISTANCE.high))
  if (most <= now) return null
  // Not farther than needed to reach that many.
  let reach: number = DISTANCE.high
  while (reach - DISTANCE.step > miles && withPay(within(programs, reach - DISTANCE.step)) === most) reach -= DISTANCE.step
  return { miles: reach, schools: most }
}

export interface Rated extends Near {
  admits: number
  year4: number
}

/**
 * The colleges the admission view counts: those that show pay, have a figure of their
 * own and an admission rate, in the 50 states and DC. The pipeline counts the same
 * ones for the typical pay of each group.
 */
export const rated = (programs: readonly Near[], states: Record<string, unknown>): Rated[] =>
  programs.filter((program): program is Rated => program.year4 !== null && program.admits !== null && program.campuses === 1 && program.state in states)

/** "University of Wisconsin-La Crosse" is UW-La Crosse. */
export const shortName = (name: string): string => name.replace('University of Wisconsin-', 'UW-').replace(/\bSaint /g, 'St. ')
