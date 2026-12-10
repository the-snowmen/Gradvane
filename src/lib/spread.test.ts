// The chart of how schools spread: what its bars count and where its dots go.

import { describe, expect, it } from 'vitest'

import { majorOf, payOf, schools, states } from '../data/files'
import { measured, programsOf, rated, within, type Near } from './programs'
import { ADMITS_BARS, MEASURES, MEASURE_NAMES, counts, isMeasure, middle, payBars, rowsOf, valueOf } from './spread'
import { halfAdmitLine, spreadLine } from './wording'

const MADISON = { label: 'Madison, WI', lat: 43.0731, lon: -89.4012 }
const all = measured(programsOf(payOf('accounting'), schools), MADISON)
const near = within(all, 100)
const having = (programs: readonly Near[], measure: (typeof MEASURES)[number]): number[] => programs.flatMap((program) => valueOf(program, measure) ?? [])

describe('the chart of how schools spread', () => {
  it('measures pay 4 years out, pay 1 year out or the admission rate', () => {
    expect(MEASURES.map((measure) => MEASURE_NAMES[measure])).toEqual(['4 years out', '1 year out', 'Admission rate'])
    expect([isMeasure('year1'), isMeasure('debt'), isMeasure(null), isMeasure('constructor')]).toEqual([true, false, false, false])
  })

  it('counts each US school that shows pay once', () => {
    const bars = payBars(all)!
    expect([bars.low, bars.high, bars.step, bars.ticks]).toEqual([15000, 145000, 5000, [20000, 40000, 60000, 80000, 100000, 120000, 140000]])
    const four = counts(having(all, 'year4'), bars)
    expect([four.length, four.reduce((sum, n) => sum + n, 0)]).toEqual([26, 666])
    expect(four.reduce((sum, n) => sum + n, 0)).toBe(majorOf('accounting').with_pay)
    // $70,000 to $75,000 holds the most schools.
    expect(four.indexOf(Math.max(...four))).toBe((70000 - bars.low) / bars.step)
    // Pay 1 year out is on the same scale, and lower.
    const one = counts(having(all, 'year1'), bars)
    expect(one.reduce((sum, n) => sum + n, 0)).toBe(494)
    expect(one.indexOf(Math.max(...one))).toBeLessThan(four.indexOf(Math.max(...four)))
  })

  it('shows no pay 1 year out for a school that shows none 4 years out, as the list does', () => {
    const hidden = all.find((program) => program.year4 === null)!
    expect(valueOf({ ...hidden, year1: 50000 }, 'year1')).toBeNull()
    expect(valueOf({ ...hidden, admits: 0.5 }, 'admits')).toBeNull()
  })

  it('counts for the admission rate the schools the admission view counts', () => {
    const colleges = rated(all, states)
    expect(colleges).toHaveLength(majorOf('accounting').admission.counted)
    const bars = counts(having(colleges, 'admits'), ADMITS_BARS)
    expect([bars.length, bars.reduce((sum, n) => sum + n, 0)]).toEqual([20, 532])
    expect(Math.round(middle(having(colleges, 'admits'))! * 100)).toBe(79)
  })

  it('puts a value on an edge in the bar that starts there, and the top of the scale in the last bar', () => {
    const scale = { low: 0, high: 1, step: 0.05, ticks: [] }
    expect(counts([0, 0.05, 0.15, 0.9999, 1], scale).map((n, i) => (n ? `${i}:${n}` : '')).filter(Boolean)).toEqual(['0:1', '1:1', '3:1', '19:2'])
    expect(counts([], scale).every((n) => n === 0)).toBe(true)
    expect(payBars([])).toBeNull()
    // One school still gets a scale with room for bars.
    expect(payBars([near[0]])).toMatchObject({ low: 65000, high: 105000 })
  })

  it('finds the school in the middle', () => {
    expect([middle([3, 1, 2]), middle([4, 1, 2, 3]), middle([])]).toEqual([2, 2.5, null])
  })

  it('keeps dots that would cover each other on rows of their own', () => {
    expect(rowsOf([0, 20, 40], 3, 9)).toEqual([0, 0, 0])
    expect(rowsOf([10, 12, 14, 16], 3, 9)).toEqual([0, 1, 2, 2])
    // In the order given, not the order along the line.
    expect(rowsOf([30, 0, 2], 2, 9)).toEqual([0, 0, 1])
    expect(rowsOf([], 3, 9)).toEqual([])
  })

  it('says what the bars count and which schools the dots are', () => {
    expect(spreadLine('year4', 666, 14, 'near Madison', 'accounting')).toBe('Bars: the 666 US schools that show pay. Dots: the 14 near Madison.')
    expect(spreadLine('year1', 494, 11, 'near Madison', 'accounting')).toBe('Bars: the 494 US schools that show pay 1 year out. Dots: the 11 near Madison.')
    expect(spreadLine('admits', 532, 1, 'in the list', 'accounting')).toBe('Bars: the 532 US schools that show pay and an admission rate. Dot: the one in the list.')
    expect(spreadLine('year4', 666, 0, 'near Nome', 'accounting')).toBe('Bars: the 666 US schools that show pay. None of them is near Nome.')
    expect(spreadLine('year4', 666, null, '', 'accounting')).toBe('The 666 US schools that show pay for accounting.')
    expect(halfAdmitLine(0.7891)).toBe('Half of schools admit under 79%')
    expect(having(near, 'year4')).toHaveLength(14)
  })
})
