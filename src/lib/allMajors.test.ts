// The list with no major picked: every school, with how many of its majors are above the US median.

import { describe, expect, it } from 'vitest'

import { costs, majorOf, schools, taughtAt } from '../data/files'
import { countTicks } from './axis'
import { allCsv, listFileName } from './csv'
import { HIGHEST_PAY, LAST, LAST_FOR_ALL, MOST_ABOVE, inOrder, lastFor, menuOrders, orderFor, orderKey, orderName } from './order'
import { ALL_MAJORS, everySchool, hasFigure, measured, within, type Near } from './programs'
import { readState, writeState } from './urlState'
import { aboveLine, allCountLine, campusLine } from './wording'

const MADISON = { label: 'Madison, WI', lat: 43.0731, lon: -89.4012 }
const near = within(measured(everySchool(schools, costs), MADISON), 100)
const named = (name: string): Near => near.find((school) => school.name === name)!
const madison = named('University of Wisconsin-Madison')

describe('all majors', () => {
  it('lists every school near a place, whatever it teaches', () => {
    expect(everySchool(schools)).toHaveLength(schools.size)
    expect(near).toHaveLength(37)
    expect(near.every((school) => school.year4 === null && school.year1 === null && school.in_state === null && school.debt === null)).toBe(true)
    expect([madison.above, madison.compared, madison.majors, madison.net]).toEqual([52, 70, 97, 16600])
  })

  it('counts a school as its own page counts it', () => {
    for (const school of near) {
      const beside = taughtAt(school.id).flatMap((row) => (row.year4 !== null && majorOf(row.major).us.year4 !== null ? [[row.year4, majorOf(row.major).us.year4!]] : []))
      expect([school.compared, school.above], school.name).toEqual([beside.length, beside.filter(([own, us]) => own > us).length])
    }
  })

  it('has no major with its id, and is kept in the address', () => {
    expect(() => majorOf(ALL_MAJORS).id).toThrow()
    expect(readState(writeState({ ...readState(''), major: ALL_MAJORS })).major).toBe(ALL_MAJORS)
  })

  it('has a figure where a school has a major to set beside the US median', () => {
    expect(near.filter((school) => hasFigure(school, true))).toHaveLength(35)
    expect(near.filter((school) => hasFigure(school, false))).toHaveLength(0)
    expect(hasFigure(named('Divine Word College'), true)).toBe(false)
  })

  it('starts with the most majors above the median, and more majors compared first among equals', () => {
    const list = inOrder(near, MOST_ABOVE)
    expect(list.slice(0, 3).map((school) => `${school.name}: ${school.above} of ${school.compared}`)).toEqual([
      'University of Wisconsin-Madison: 52 of 70',
      'Marquette University: 28 of 32',
      'Northern Illinois University: 19 of 41',
    ])
    const counted = list.filter((school) => school.compared > 0)
    expect(counted.every((school, i) => i === 0 || school.above < counted[i - 1].above || (school.above === counted[i - 1].above && school.compared <= counted[i - 1].compared))).toBe(true)
    // A school with nothing to compare has no count. It is last in both directions, not first among the fewest.
    for (const up of [true, false]) expect(inOrder(near, { by: 'above', up }).slice(-2).every((school) => school.compared === 0)).toBe(true)
    expect(inOrder(near, { by: 'majors', up: false })[0].name).toBe('University of Wisconsin-Madison')
  })

  it('has no order by pay, and a major has none by the counts', () => {
    expect(orderFor(HIGHEST_PAY, false, 'net', true)).toEqual(MOST_ABOVE)
    expect(orderFor({ by: 'year1', up: true }, false, 'net', true)).toEqual(MOST_ABOVE)
    expect(orderFor({ by: 'majors', up: false }, false, 'net', true)).toEqual({ by: 'majors', up: false })
    expect(orderFor({ by: 'net', up: true }, false, 'net', true)).toEqual({ by: 'net', up: true })
    expect(orderFor({ by: 'miles', up: true }, true, 'net', true)).toEqual(MOST_ABOVE)
    expect(orderFor(MOST_ABOVE, false, 'in_state')).toEqual(HIGHEST_PAY)
    expect(orderFor({ by: 'majors', up: false }, false)).toEqual(HIGHEST_PAY)
    expect(menuOrders(MOST_ABOVE, false, 'net', true).map(orderKey)).toEqual(['above-down', 'above-up', 'miles-up', 'miles-down', 'name-up', 'net-up'])
    expect(orderName(MOST_ABOVE)).toBe('Most above the US median')
  })

  it('shows only figures of the whole school in the last column', () => {
    expect(LAST_FOR_ALL).toEqual(LAST.filter((last) => last !== 'in_state' && last !== 'debt'))
    expect(LAST.map((last) => lastFor(last, true))).toEqual(['net', 'net', 'net', 'debt_all', 'tuition_in', 'tuition_out'])
    expect(LAST.map((last) => lastFor(last, false))).toEqual(LAST)
  })

  it('says how many schools there are and how many can be compared', () => {
    expect(allCountLine(near, 'within 100 miles')).toBe('**37 schools** within 100 miles. 35 have a major with earnings to compare.')
    expect(allCountLine(everySchool(schools), 'in the US')).toBe('**2,142 schools** in the US. 1,755 have a major with earnings to compare.')
    expect(allCountLine([], 'within 25 miles')).toBe('**No school** within 25 miles.')
    expect(allCountLine([madison], 'in Wisconsin within 25 miles')).toBe('**1 school** in Wisconsin within 25 miles. It has a major with earnings to compare.')
    expect(allCountLine([{ compared: 0 }], 'within 25 miles')).toBe('**1 school** within 25 miles. It has no major with earnings to compare.')
    expect(allCountLine([{ compared: 3 }, { compared: 1 }], 'within 25 miles')).toBe('**2 schools** within 25 miles. All have a major with earnings to compare.')
    expect(allCountLine([{ compared: 0 }, { compared: 1 }], 'within 25 miles')).toBe('**2 schools** within 25 miles. 1 has a major with earnings to compare.')
    expect(allCountLine([{ compared: 0 }, { compared: 0 }], 'within 25 miles')).toBe('**2 schools** within 25 miles. None has a major with earnings to compare.')
  })

  it('says a school’s count in words, and that it covers several campuses', () => {
    expect(aboveLine(madison)).toBe('52 of 70 majors above the US median')
    expect(aboveLine({ above: 1, compared: 1 })).toBe('1 of 1 major above the US median')
    expect(aboveLine({ above: 0, compared: 0 })).toBe('No major with earnings to compare')
    const milwaukee = named('University of Wisconsin-Milwaukee')
    expect(campusLine(milwaukee, true)).toBe('Covers 2 campuses, 1 state')
    // With a major picked, the same row shows no pay, so it has nothing to say that about.
    expect(campusLine(milwaukee)).toBeNull()
    expect(campusLine(madison, true)).toBeNull()
  })

  it('names round counts on the scale of its bars, at most five', () => {
    expect(countTicks(70)).toEqual([20, 40, 60])
    expect(countTicks(90)).toEqual([20, 40, 60, 80])
    expect(countTicks(115)).toEqual([50, 100])
    expect(countTicks(7)).toEqual([2, 4, 6])
    expect(countTicks(3)).toEqual([1, 2, 3])
    expect(countTicks(0)).toEqual([])
    for (let most = 1; most <= 300; most++) expect(countTicks(most).length, String(most)).toBeLessThanOrEqual(5)
  })

  it('is a CSV file with the counts, and nothing for a school with none to compare', () => {
    const rows = allCsv(inOrder(near, MOST_ABOVE), 'net').trimEnd().split('\n')
    expect(rows[0]).toBe('school,state,miles,majors_above_us_median,majors_compared,majors,net_price,unitid,source')
    expect(rows).toHaveLength(38)
    expect(rows[1]).toMatch(/^University of Wisconsin-Madison,WI,0(\.\d)?,52,70,97,16600,240444,/)
    expect(rows.at(-1)).toMatch(/^[^,]+,[A-Z]{2},[\d.]+,,0,\d+,\d*,\d{6},/)
    expect(allCsv(everySchool(schools).map((school) => ({ ...school, miles: null })), 'debt_all').split('\n')[0]).toBe(
      'school,state,majors_above_us_median,majors_compared,majors,median_debt_all_majors,unitid,source',
    )
    expect(listFileName({ name: 'All majors' }, '100 miles from Madison, WI')).toBe('gradvane-all-majors-100-miles-from-madison-wi.csv')
  })
})
