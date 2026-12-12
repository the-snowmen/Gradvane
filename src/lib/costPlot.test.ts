import { describe, expect, it } from 'vitest'

import { costs, majors, payOf, schools } from '../data/files'
import { along } from './axis'
import { AXES, closest, pairsOf, plotScale } from './costPlot'
import { measured, programsOf } from './programs'
import { START, readState, writeState } from './urlState'

const accounting = measured(programsOf(payOf('accounting'), schools, costs), null)
const wvu = accounting.find(({ id }) => id === '238032')!
const lutheran = accounting.find(({ id }) => id === '240338')!

describe('cost versus earnings', () => {
  it('uses the selected year independently and keeps only complete pairs in price order', () => {
    const four = pairsOf(accounting, 'net', 'year4')
    const one = pairsOf(accounting, 'net', 'year1')
    expect(four).toHaveLength(663)
    expect(one).toHaveLength(514)
    expect(four.find((item) => item.school === lutheran)).toBeUndefined()
    expect(one.find((item) => item.school === lutheran)).toEqual({ school: lutheran, cost: 24761, pay: 67040 })
    expect(four.find((item) => item.school === wvu)?.cost).toBe(18020)
    expect(four.every(({ cost }, i) => !i || cost >= four[i - 1].cost)).toBe(true)
  })

  it('keeps the plotted values and coverage consistent with the source for every major, axis and year', () => {
    for (const major of majors) {
      const rows = measured(programsOf(payOf(major.id), schools, costs), null)
      for (const axis of AXES) {
        for (const year of ['year1', 'year4'] as const) {
          const name = `${major.id}, ${axis}, ${year}`
          const pairs = pairsOf(rows, axis, year)
          expect(pairs.length, name).toBe(rows.filter((school) => school[year] !== null && school[axis] != null).length)
          expect(pairs.every(({ cost, pay, school }) => cost === Math.max(0, school[axis]!) && pay === school[year]), name).toBe(true)
          const x = plotScale(pairs.map(({ cost }) => cost), 4)
          const y = plotScale(pairs.map(({ pay }) => pay), 4)
          expect(pairs.every(({ cost, pay }) => cost >= x.low * 1000 && cost <= x.high * 1000 && pay >= y.low * 1000 && pay <= y.high * 1000), name).toBe(true)
        }
      }
    }
  })

  it('keeps zero costs, withholds missing costs and does not substitute a different type of debt', () => {
    const school = { ...wvu, tuition_in: 0, net: null, debt: null, debt_all: 19500 }
    expect(pairsOf([school], 'tuition_in', 'year4')[0].cost).toBe(0)
    expect(pairsOf([school], 'net', 'year4')).toEqual([])
    expect(pairsOf([school], 'debt', 'year4')).toEqual([])
    expect(pairsOf([school], 'debt_all', 'year4')[0].cost).toBe(19500)
    expect(pairsOf([], 'net', 'year1')).toEqual([])
  })

  it('uses finite, nonnegative scales with space for the values and a small number of ticks', () => {
    for (const values of [[], [0], [9500], [24500, 24500], [3, 4], [23000, 270000], accounting.flatMap((item) => item.year1 ?? [])]) {
      for (const steps of [4, 6]) {
        const scale = plotScale(values, steps)
        expect(scale.low).toBeGreaterThanOrEqual(0)
        expect(scale.high).toBeGreaterThan(scale.low)
        expect(scale.ticks.length).toBeLessThanOrEqual(steps + 3)
        for (const value of values) {
          const x = along(value, scale, 10, 300)
          expect(x >= 10 && x <= 300).toBe(true)
        }
      }
    }
  })

  it('uses the nearest dot, handles overlapping schools and ignores empty space', () => {
    const points = [wvu, lutheran].map((school) => ({ school, cost: 20000, pay: 60000, x: 20, y: 30 }))
    expect(closest(points, 23, 27)).toBe(wvu.id)
    expect(closest(points, 21, 30, wvu.id)).toBe(lutheran.id)
    expect(closest(points, 20, 30, lutheran.id)).toBe(lutheran.id)
    expect(closest(points, 50, 35)).toBeNull()
    expect(closest([points[0], { ...points[1], x: 23 }], 23, 31)).toBe(lutheran.id)
  })

  it('shares chart choices without changing the list or the distribution measure', () => {
    for (const costAxis of AXES) {
      const state = { ...START, view: 'cost' as const, focus: 'WI', limits: { tuition_out: 25000 }, costAxis, costYear: 'year1' as const, school: lutheran.id }
      expect(readState(writeState(state))).toEqual(state)
    }
    expect(readState('#view=cost&cost=constructor&earnings=10')).toEqual({ ...START, view: 'cost' })
  })
})
