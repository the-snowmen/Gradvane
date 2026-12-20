// The CSV of the list, and the download tables against what the page says about them.

import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { DOWNLOADS, costs, downloads, majorOf, payOf, schools, taughtAt } from '../data/files'
import { PAY_SOURCE, allCsv, listCsv, listFileName, pageCsv, pageFileName, releaseDay, sizeText, toCsv } from './csv'
import { inOrder } from './order'
import { measured, programsOf, within } from './programs'

const MADISON = { label: 'Madison, WI', lat: 43.08, lon: -89.39 }
const accounting = majorOf('accounting')
const all = programsOf(payOf('accounting'), schools, costs)
const near = within(measured(all, MADISON), 100)
/** The rows of a file. No value in these files has a line break in it. */
const lines = (csv: string): string[][] =>
  csv
    .trimEnd()
    .split('\n')
    .map((line) => [...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map(([, quoted, plain]) => (quoted === undefined ? plain : quoted.replaceAll('""', '"'))))

describe('a CSV file', () => {
  it('labels income-adjusted prices exactly once and preserves other chosen columns', () => {
    const row = { ...near.find((item) => item.id === '240444')!, net: 3424 }
    for (const text of [listCsv([row], accounting, 'in_state', 0), allCsv([row], 'debt_all', 0), listCsv([row], accounting, 'net', 0)]) {
      const [columns, school] = lines(text)
      expect(columns).toHaveLength(school.length)
      expect(school.at(-1)).toBe(PAY_SOURCE)
      expect(columns.filter((label) => label.startsWith('net_price'))).toEqual(['net_price_selected_income'])
      expect(school[columns.indexOf('net_price_selected_income')]).toBe('3424')
      expect(text).not.toContain('30,000')
    }
    expect(listCsv([row], accounting, 'in_state', 0)).toContain('share_working_in_state,net_price_selected_income')
  })

  it('sets a value with a comma, a quote or a line break in quotes, and writes nothing for a missing one', () => {
    expect(toCsv(['a', 'b'], [['x, y', 'say "hi"'], [null, undefined], [0, 'two\nlines']])).toBe('a,b\n"x, y","say ""hi"""\n,\n0,"two\nlines"\n')
  })

  it('holds the schools listed, in the order shown, with the federal ID, the code and the release', () => {
    const listed = inOrder(near, { by: 'miles', up: true })
    const [head, first, ...rest] = lines(listCsv(listed, accounting, 'in_state'))
    expect(head).toEqual(['school', 'state', 'miles', 'median_1yr', 'median_4yr', 'share_working_in_state', 'unitid', 'major', 'cip4', 'source'])
    expect(first.at(-1)).toBe(PAY_SOURCE)
    expect(first.slice(0, 9)).toEqual(['University of Wisconsin-Madison', 'WI', String(Math.round(listed[0].miles! * 10) / 10), '69389', '101390', '43', '240444', 'Accounting', '5203'])
    expect(rest).toHaveLength(listed.length - 1)
    expect(rest.map((row) => row[6])).toEqual(listed.slice(1).map((program) => program.id))
    expect(PAY_SOURCE).toBe('US Department of Education, College Scorecard (October and November 2026). Adapted by Gradvane. https://gradvane.mikehuang.dev/downloads/2026-12-20-r2/SOURCES.txt')
  })

  it('leaves a figure the source holds back empty, and never writes 0 for it', () => {
    const without = near.filter((program) => program.year4 === null && program.year1 === null)
    expect(without.length).toBeGreaterThan(0)
    for (const row of lines(listCsv(without, accounting, 'in_state')).slice(1)) expect(row.slice(3, 5)).toEqual(['', ''])
  })

  it('keeps a reported first year on both downloads when year four is missing', () => {
    const one = near.find((program) => program.id === '240338')!
    expect(lines(listCsv([one], accounting, 'net'))[1].slice(3, 6)).toEqual(['67040', '', String(one.net)])
    const taught = taughtAt(one.id).find((row) => row.major === accounting.id)!
    expect(lines(pageCsv(one, [{ ...taught, of: accounting }]))[1].slice(1, 5)).toEqual(['67040', '', '', '76194'])
  })

  it('has the figure the last column shows, and a column of states in place of miles for the whole US', () => {
    const whole = measured(all, null)
    const [head, ...rows] = lines(listCsv(whole.slice(0, 3), accounting, 'net'))
    expect(head).toEqual(['school', 'state', 'median_1yr', 'median_4yr', 'net_price', 'unitid', 'major', 'cip4', 'source'])
    expect(rows.map((row) => row[4])).toEqual(whole.slice(0, 3).map((program) => String(program.net ?? '')))
    expect(lines(listCsv(near, accounting, 'tuition_out'))[0][5]).toBe('tuition_out_of_state')
    const owed = lines(listCsv(near, accounting, 'debt_all'))
    expect([owed[0][5], owed.find((row) => row[6] === '240444')![5]]).toEqual(['median_debt_all_majors', '18375'])
  })

  it('holds the majors of a school, with the count only beside the pay it is for', () => {
    const madison = schools.get('240444')!
    const taught = taughtAt('240444').map((row) => ({ ...row, of: majorOf(row.major) }))
    const [head, ...rows] = lines(pageCsv(madison, taught.filter((line) => line.major === 'accounting' || line.year4 === null).slice(0, 2)))
    expect(head).toEqual(['major', 'median_1yr', 'median_4yr', 'graduates_counted', 'us_median_4yr', 'school', 'unitid', 'cip4', 'source'])
    expect(rows.every((row) => row.at(-1) === PAY_SOURCE)).toBe(true)
    const paid = rows.find((row) => row[0] === 'Accounting')!
    expect(paid.slice(1, 8)).toEqual(['69389', '101390', '90', '76194', 'University of Wisconsin-Madison', '240444', '5203'])
    expect(rows.find((row) => row[0] !== 'Accounting')!.slice(1, 4)).toEqual(['', '', ''])
  })

  it('is named after what it holds', () => {
    expect(listFileName(accounting, '100 miles from La Crosse, WI')).toBe('gradvane-accounting-100-miles-from-la-crosse-wi.csv')
    expect(listFileName(accounting, 'Whole US')).toBe('gradvane-accounting-whole-us.csv')
    expect(pageFileName('UW-Madison')).toBe('gradvane-uw-madison-majors.csv')
  })
})

describe('the download tables', () => {
  it('are the six the Data page lists, each with its rows, its size and its checksum', () => {
    expect(downloads.tables.map((table) => table.id)).toEqual(['colleges', 'majors', 'program_earnings', 'state_field_earnings', 'state_prices', 'college_costs'])
    for (const table of downloads.tables) {
      const file = readFileSync(path.join(DOWNLOADS, table.file))
      expect(file.length, table.id).toBe(table.bytes)
      expect(createHash('sha256').update(file).digest('hex'), table.id).toBe(table.sha256)
      const [head, ...rows] = file.toString('utf8').trimEnd().split('\n')
      expect(head.split(','), table.id).toEqual(table.columns.map(([name]) => name))
      expect(rows.length, table.id).toBe(table.rows)
      expect(table.file.startsWith(`${downloads.release}/`) && table.file.endsWith('.csv'), table.id).toBe(true)
    }
  })

  it('hold every college and major, not only the ones a search lists', () => {
    const rows = Object.fromEntries(downloads.tables.map((table) => [table.id, table.rows]))
    expect([rows.colleges, rows.college_costs]).toEqual([schools.size, schools.size])
    expect(rows.program_earnings).toBe(53264)
  })

  it('say their size and their day in words', () => {
    expect([sizeText(400), sizeText(20_400), sizeText(170_000), sizeText(3_010_000)]).toEqual(['1 KB', '20 KB', '0.2 MB', '3.0 MB'])
    expect(releaseDay('2026-12-09')).toBe('December 9, 2026')
    expect(releaseDay('next')).toBe('next')
    expect(releaseDay(downloads.release)).toMatch(/^[A-Z][a-z]+ \d{1,2}, \d{4}(, revision \d+)?$/)
  })
})
