import { describe, expect, it } from 'vitest'

import { costs, payOf, schools } from '../data/files'
import { costsForIncome } from './explore'
import { blockers, explain, inList, onMap, suggestions, type Filters } from './filters'
import { WHOLE_US, hasPay, measured, programsOf, withPay } from './programs'
import { START, hides, isWhole, readState, writeState } from './urlState'

const all = measured(programsOf(payOf('accounting'), schools, costs), null)
const start: Filters = { all: false, hide: true, focus: null, miles: null, band: null, limits: {} }
const wvu = all.find(({ id }) => id === '238032')!
const lutheran = all.find(({ id }) => id === '240338')!

describe('filter explanations and recovery', () => {
  it('offers the smallest useful dollar increase while preserving other limits and the state', () => {
    const filters = { ...start, focus: 'WI', limits: { net: 10000, sector: 'public' as const } }
    const options = suggestions(all, filters, 'Wisconsin')
    expect(options[0]).toMatchObject({ school: 'UW-Parkside', count: 1, changes: { limits: { net: 11233, sector: 'public' } } })
    expect(all.filter((row) => inList(row, { ...filters, ...options[0].changes }))).toHaveLength(1)
    const sample = [null, 10500, 10500, 11000].map((net) => ({ ...wvu, net }))
    expect(suggestions(sample, { ...start, limits: { net: 10000 } }, null)[0]).toMatchObject({ count: 2, changes: { limits: { net: 10500 } } })
  })

  it('compares the same Wisconsin programs with different income ranges without changing the source', () => {
    const filters = { ...start, focus: 'WI', limits: { net: 10000 } }
    const counts = [null, 0, 1, 2, null].map((income) => {
      const rows = measured(programsOf(payOf('accounting'), schools, costsForIncome(costs, income)), null)
      return rows.filter((school) => inList(school, filters)).length
    })
    expect(counts).toEqual([0, 8, 10, 4, 0])
  })

  it('explains admission, graduation and school type filters and excludes unknown rates only when needed', () => {
    const filters = { ...start, limits: { sector: 'private' as const, admit_min: 20, admit_max: 80, grad_min: 60 } }
    const row = { ...wvu, public: true, admits: 0.815, finish: null }
    expect(blockers(row, filters)).toEqual(['sector', 'admit_max', 'grad_min'])
    expect(explain(row, filters, null).changes).toEqual({ limits: { admit_min: 20 } })
    expect(inList({ ...row, public: false, admits: 0.8, finish: 0.60 }, filters)).toBe(true)
    expect(inList({ ...row, public: false, admits: 0.804, finish: 0.60 }, filters)).toBe(false)
    expect(blockers({ ...row, admits: 0.4975 }, { ...start, limits: { admit_min: 50 } })).toEqual(['admit_min'])
    expect(blockers({ ...row, admits: null }, start)).toEqual([])
    expect(readState(writeState({ ...START, limits: filters.limits })).limits).toEqual(filters.limits)
    expect(readState('#sector=other&grad_min=101&admit_min=-1&admit_max=3.5&income=0')).toEqual(START)
  })

  it('counts either year for reported pay and only year four for a pay range', () => {
    expect(withPay(all)).toBe(687)
    expect(lutheran).toMatchObject({ year4: null, year1: 67040 })
    expect(inList(lutheran, start)).toBe(true)
    expect(blockers(lutheran, { ...start, band: 3 })).toEqual(['band'])
    expect(inList({ ...lutheran, year1: null }, start)).toBe(false)
  })

  it('shows the number that will match choosing a different state and previews an exact count for each fix', () => {
    const filters = { ...start, focus: 'WI', band: 4 }
    expect(all.filter((program) => program.state === 'WI')).toHaveLength(26)
    expect(all.filter((program) => inList(program, filters))).toHaveLength(0)
    expect(all.filter((program) => onMap(program, filters))).toHaveLength(24)
    expect(suggestions(all, filters, 'Wisconsin')).toEqual([
      { count: 20, actions: ['Remove the pay range'], changes: { band: null } },
      { count: 24, actions: ['Remove the Wisconsin filter'], changes: { focus: null } },
    ])
  })

  it('names every exclusion and changes only the necessary filters', () => {
    const filters = { ...start, focus: 'WI', limits: { net: 18000, tuition_in: 11000 } }
    const { changes, reasons } = explain(wvu, filters, 'Wisconsin')
    expect(reasons.map(({ why }) => why)).toEqual(['Annual net price of $18,020 exceeds $18,000', 'Outside Wisconsin'])
    expect(changes).toEqual({ focus: null, limits: { tuition_in: 11000 } })
    expect(inList(wvu, { ...filters, ...changes })).toBe(true)
    expect(filters.limits.net).toBe(18000)
    const noPrice = { ...wvu, net: null }
    expect(explain(noPrice, filters, 'Wisconsin').reasons[0].why).toBe('No figure for annual net price')
    expect(suggestions([wvu, noPrice], filters, 'Wisconsin')).toMatchObject([{ count: 2, changes }])
  })

  it('expands to the closest useful stop and keeps schools without pay visible when crossing to the whole US', () => {
    const local = { ...start, miles: 50, hide: false }
    const sample = [50.1, 74, 76].map((miles) => ({ ...wvu, miles }))
    expect(suggestions(sample, local, null)).toEqual([{ actions: ['Expand to 75 miles'], changes: { miles: 75 }, count: 2 }])
    const far = { ...wvu, miles: 301, year4: null, year1: null }
    const option = suggestions([far], local, null)[0]
    expect(option).toMatchObject({ changes: { miles: WHOLE_US, hide: false }, count: 1 })
    const restored = readState(writeState({ ...START, from: { label: 'Milwaukee, WI', lat: 43.06, lon: -87.97 }, ...option.changes }))
    expect(isWhole(restored)).toBe(true)
    expect(hides(restored)).toBe(false)
    expect(suggestions(all, start, null)).toEqual([])
  })

  it('keeps explanations, suggestions and results in sync for overlapping filters', () => {
    for (const filters of [
      { ...start, hide: false, band: 1, focus: 'WI', limits: { debt_all: 0, net: 10000 } },
      { ...start, band: 4, focus: 'MN', limits: { tuition_out: 10000, net: 15000 } },
      { ...start, all: true, focus: 'WI', limits: { net: 0 } },
    ]) {
      expect(all.every((school) => inList(school, filters) === (blockers(school, filters).length === 0))).toBe(true)
      expect(all.every((school) => inList(school, { ...filters, ...explain(school, filters, 'State').changes }))).toBe(true)
      const options = suggestions(all, filters, 'State')
      expect(options.length).toBeGreaterThan(0)
      for (const option of options) expect(all.filter((school) => inList(school, { ...filters, ...option.changes }))).toHaveLength(option.count)
    }
    expect(blockers({ ...all.find(hasPay)!, compared: 0 }, { ...start, all: true })).toEqual(['hide'])
  })
})
