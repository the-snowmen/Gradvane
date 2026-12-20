// The schools that teach a major: which are near, in what order, and which are in the admission view.

import type { ListCost, Major, Pay, Place, Program, School } from '../data/types'
import { milesBetween } from './geo'

export const DISTANCE = { low: 25, high: 300, step: 25 } as const
/** The last stop of the distance slider, past the longest distance: every school in the US. */
export const WHOLE_US = DISTANCE.high + DISTANCE.step
/** With fewer schools than this showing pay, the list offers a longer distance. */
export const FEW = 5

/** What the address and the Major field call the list of every school, whatever it teaches. No major has this id. */
export const ALL_MAJORS = 'all'

/** Narrow a combined search to the field actually reported at a school. */
export function atSchool(major: Major, school: string): Major {
  if (!major.byCode) return major
  const code = major.schoolCodes?.[school]
  const us = code && major.byCode[code]
  return { ...major, codes: major.codes.filter(([id]) => id === code), us: us || { year1: null, year4: null } }
}

export interface Near extends Program {
  /** Null when no place was chosen. */
  miles: number | null
}

/** The schools of a major's file, each with its own facts, and with its tuition and net price once those are read. */
export function programsOf(pay: readonly Pay[], schools: ReadonlyMap<string, School>, costs?: ReadonlyMap<string, ListCost> | null): Program[] {
  return pay.flatMap(({ school, ...figures }) => {
    const found = schools.get(school)
    return found ? [{ ...found, ...figures, ...costs?.get(school) }] : []
  })
}

/** Every school as a row of the list of all majors: no pay of one major, and its tuition and net price once those are read. */
export const everySchool = (schools: ReadonlyMap<string, School>, costs?: ReadonlyMap<string, ListCost> | null): Program[] =>
  [...schools.values()].map((school) => ({ ...school, code: '', year1: null, year4: null, counted: null, in_state: null, debt: null, ...costs?.get(school.id) }))

/** The two cohorts are reported independently. Counts and comparisons with the US still use year four. */
export const hasPay = ({ year1, year4 }: Pick<Pay, 'year1' | 'year4'>): boolean => year1 !== null || year4 !== null

export const reportedPay = ({ year1, year4 }: Pick<Pay, 'year1' | 'year4'>): number[] => [year1, year4].filter((pay) => pay !== null)

/** Only for an existing program with a missing median. A missing program has no suppression status. */
export function missingPay(major: Major | null, id: string, year: 'year1' | 'year4') {
  const unavailable = major?.unavailable?.[year]
  if (!unavailable) return 'Not reported'
  return unavailable.includes(id) ? 'Unavailable' : 'Withheld for privacy'
}

export function missingNote(major: Major | null, program: Pick<Program, 'id' | 'year1' | 'year4'>) {
  const first = program.year1 === null && missingPay(major, program.id, 'year1')
  const fourth = program.year4 === null && missingPay(major, program.id, 'year4')
  if (first && first === fourth) return `Earnings ${first.toLowerCase()} for both years.`
  return [first && `One-year earnings ${first.toLowerCase()}.`, fourth && `Four-year earnings ${fourth.toLowerCase()}.`].filter(Boolean).join(' ')
}

/** With all majors, a figure means at least one major to set beside the US median. */
export const hasFigure = (program: Program, all: boolean): boolean => (all ? program.compared > 0 : hasPay(program))

/** Every school with its distance from a place, if there is one. */
export const measured = (programs: readonly Program[], place: Place | null): Near[] =>
  programs.map((program) => ({ ...program, miles: place ? milesBetween(place, program) : null }))

export const inRadius = (program: Near, miles: number | null): boolean => miles === null || (program.miles !== null && program.miles <= miles)

/** The schools within a distance, or all of them for null: highest pay first, then the ones that show none, nearest first. */
export const within = (programs: readonly Near[], miles: number | null): Near[] =>
  programs
    .filter((program) => inRadius(program, miles))
    .toSorted((a, b) => Number(hasPay(b)) - Number(hasPay(a)) || (b.year4 ?? -1) - (a.year4 ?? -1) || (a.miles ?? 0) - (b.miles ?? 0))

export const withPay = (programs: readonly Near[]): number => programs.filter(hasPay).length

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
