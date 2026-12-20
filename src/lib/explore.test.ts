import { describe, expect, it } from 'vitest'

import { costs, payOf, schools } from '../data/files'
import { dotKind } from '../map/dots'
import outlines from '../map/insets.json'
import { favoriteIds } from '../ui/Favorites'
import { costsForIncome, mapStep, metricText, withinBudget } from './explore'
import { measured, programsOf } from './programs'
import { START, readState, writeState } from './urlState'

const accounting = measured(programsOf(payOf('accounting'), schools, costs), null)
const example = accounting[0]

describe('cost limits', () => {
  it('keeps known zero net prices and never substitutes the average for a missing band', () => {
    const row = { ...costs.get('240444')!, bands: [0, null, 15000, 20000, 25000] }
    const source = new Map([[row.id, row]])
    expect(costsForIncome(source, 0)?.get(row.id)?.net).toBe(0)
    expect(costsForIncome(source, 1)?.get(row.id)?.net).toBeNull()
    expect(costsForIncome(source, null)).toBe(source)
    expect(row.net).toBe(16600)
  })

  it('checks every active limit against the original dollar value', () => {
    const program = { ...example, net: 15001, debt_all: 23000, tuition_in: 9500, tuition_out: 34000 }
    expect(withinBudget(program, { net: 15001, debt_all: 23000, tuition_in: 9500 })).toBe(true)
    expect(withinBudget(program, { net: 15000, debt_all: 23000 })).toBe(false)
    expect(withinBudget(program, { tuition_in: 15000, tuition_out: 15000 })).toBe(false)
  })

  it('shows the same price users need to include West Virginia University', () => {
    const school = accounting.find(({ id }) => id === '238032')!
    expect(metricText(school, 'net')).toBe('$18,020')
    expect(withinBudget(school, { net: 18000 })).toBe(false)
    expect(withinBudget(school, { net: 18020 })).toBe(true)
  })

  it('distinguishes missing amounts from zero', () => {
    expect(withinBudget({ ...example, net: null }, {})).toBe(true)
    expect(withinBudget({ ...example, net: null }, { net: 0 })).toBe(false)
    expect(withinBudget({ ...example, net: 0 }, { net: 0 })).toBe(true)
  })

  it('saves valid limits and the map choice in shared links', () => {
    const state = { ...START, metric: 'debt_all' as const, limits: { net: 0, tuition_out: 12500, tuition_in: 7500, debt_all: 19000 } }
    expect(readState(writeState(state))).toEqual(state)
    expect(readState('#map=unknown&net=-1&tuition_in=1.2&tuition_out=9e4&debt_all=12345678')).toEqual(START)
  })
})

describe('map colors and regional outlines', () => {
  it('uses the displayed value even when the major has no pay figure', () => {
    const program = { ...example, year4: null, net: 19965, tuition_out: 19965, debt_all: null, admits: 0.747 }
    expect(dotKind(program, false)).toBe('none')
    expect(dotKind(program, false, 'net')).toBe('ramp-3')
    expect(metricText(program, 'net')).toBe('$19,965')
    expect(dotKind(program, true, 'tuition_out')).toBe('ramp-3')
    expect(dotKind(program, false, 'admits')).toBe('ramp-2')
    expect(metricText(program, 'admits')).toBe('74.7%')
    expect(mapStep(program, false, 'debt_all')).toBeNull()
    expect(dotKind(program, true, 'debt_all')).toBe('none')
  })

  it('keeps every campus inside its inset', () => {
    for (const [code, shape] of Object.entries(outlines)) {
      const matches = [...schools.values()].filter((school) => school.state === code)
      expect(matches.length).toBeGreaterThan(0)
      for (const school of matches) {
        expect(Math.abs((school.lon - shape.lon) * shape.dx)).toBeLessThan(44)
        expect(Math.abs((school.lat - shape.lat) * shape.dy)).toBeLessThan(22)
      }
    }
  })
})

it('recovers favorites from invalid or duplicate browser data', () => {
  expect(favoriteIds(null)).toEqual([])
  expect(favoriteIds('oops')).toEqual([])
  expect(favoriteIds('["240268",null,240329,"240268","bogus","240329"]')).toEqual(['240268', '240329'])
})
