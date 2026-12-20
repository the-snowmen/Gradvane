// The list on screen as a CSV file, made in the browser from the rows already loaded,
// and the words the Data page says about the download tables.

import type { Major, School, Taught } from '../data/types'
import type { Last } from './order'
import type { Near } from './programs'
import { NOTES_URL, SOURCES } from './sources'

type Cell = string | number | null | undefined

/** One value of a CSV file. A value with a comma, a quote or a line break is set in quotes. Nothing is written for a missing one, never 0. */
const cell = (value: Cell): string => {
  const text = value === null || value === undefined ? '' : String(value)
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

export const toCsv = (columns: readonly string[], rows: readonly (readonly Cell[])[]): string => [columns, ...rows].map((row) => row.map(cell).join(',')).join('\n') + '\n'

/** Which release of the College Scorecard the pay is from, for the last column of a file. */
export const PAY_SOURCE = `${SOURCES.scorecard.by}, ${SOURCES.scorecard.name} (October and November 2026). Adapted by Gradvane. ${NOTES_URL}`

/** What the last column of the list is called in a file. */
const LAST_NAMES: Readonly<Record<Last, string>> = {
  in_state: 'share_working_in_state',
  net: 'net_price',
  debt: 'median_debt',
  debt_all: 'median_debt_all_majors',
  tuition_in: 'tuition_in_state',
  tuition_out: 'tuition_out_of_state',
}

// User-initiated exports reflect the displayed price, without writing the income range into the file.
const lastNames = (last: Last, income: number | null) => income === null
  ? [LAST_NAMES[last]] : [...(last === 'net' ? [] : [LAST_NAMES[last]]), 'net_price_selected_income']

/**
 * The schools listed, in the order shown, with the columns on screen and then the school's
 * federal ID, the major with the federal code its figures are reported under, and the
 * release of the data. Figures are as the source gives them, not rounded as on screen.
 */
export function listCsv(listed: readonly Near[], major: Major, last: Last, income: number | null = null): string {
  const near = listed.some((program) => program.miles !== null)
  return toCsv(
    ['school', 'state', ...(near ? ['miles'] : []), 'median_1yr', 'median_4yr', ...lastNames(last, income), 'unitid', 'major', 'cip4', 'source'],
    listed.map((program) => [
      program.name,
      program.state,
      ...(near ? [program.miles === null ? null : Math.round(program.miles * 10) / 10] : []),
      program.year1,
      program.year4,
      program[last],
      ...(last !== 'net' && income !== null ? [program.net] : []),
      program.id,
      major.name,
      program.code,
      PAY_SOURCE,
    ]),
  )
}

/**
 * The list of all majors, in the order shown: each school's count of majors above the US
 * median for the same major, how many were compared, and how many it teaches.
 */
export function allCsv(listed: readonly Near[], last: Last, income: number | null = null): string {
  const near = listed.some((program) => program.miles !== null)
  return toCsv(
    ['school', 'state', ...(near ? ['miles'] : []), 'majors_above_us_median', 'majors_compared', 'majors', ...lastNames(last, income), 'unitid', 'source'],
    listed.map((program) => [
      program.name,
      program.state,
      ...(near ? [program.miles === null ? null : Math.round(program.miles * 10) / 10] : []),
      // No count where there was nothing to compare, never 0.
      program.compared === 0 ? null : program.above,
      program.compared,
      program.majors,
      program[last],
      ...(last !== 'net' && income !== null ? [program.net] : []),
      program.id,
      PAY_SOURCE,
    ]),
  )
}

/** The majors listed on a school's page, in the order shown. */
export function pageCsv(school: School, lines: readonly (Taught & { of: Major })[]): string {
  return toCsv(
    ['major', 'median_1yr', 'median_4yr', 'graduates_counted', 'us_median_4yr', 'school', 'unitid', 'cip4', 'source'],
    lines.map(({ of, year1, year4, counted }) => [
      of.name,
      year1,
      year4,
      year4 === null ? null : counted,
      of.us.year4,
      school.name,
      school.id,
      of.codes.map(([code]) => code).join(';'),
      PAY_SOURCE,
    ]),
  )
}

/** Words as part of a file's name: lower case, with a hyphen for anything that is not a letter or a digit. */
const slug = (words: string): string =>
  words
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/** The name of the list's file: the major, and the place with its distance or the whole US. */
export const listFileName = (major: Pick<Major, 'name'>, where: string): string => `gradvane-${slug(major.name)}-${slug(where)}.csv`
export const pageFileName = (school: string): string => `gradvane-${slug(school)}-majors.csv`

/** The size of a file as the Data page says it. */
export const sizeText = (bytes: number): string => (bytes < 95_000 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1e6).toFixed(1)} MB`)

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** The day a release is named after, in words: "2026-12-09" is December 9, 2026. */
export function releaseDay(release: string, suffix = ''): string {
  const found = /^(\d{4})-(\d{2})-(\d{2})(?:-r(\d+))?$/.exec(release)
  const month = found && MONTHS[Number(found[2]) - 1]
  return found && month ? `${month} ${Number(found[3])}, ${found[1]}${suffix}${found[4] ? `, revision ${found[4]}` : ''}` : release
}
