import { describe, expect, it } from 'vitest'

import { costs, payOf, schools } from '../data/files'
import { COLUMNS, HIGHEST_PAY, LAST, LAST_CHOICES, LAST_UNITS, inOrder, isLast, menuOrders, orderFor, orderFrom, orderKey, pressed, type Column } from './order'
import { hasPay, measured, programsOf, shortName, within } from './programs'

const MADISON = { label: 'Madison, WI', lat: 43.08, lon: -89.39 }
const near = within(measured(programsOf(payOf('accounting'), schools, costs), MADISON), 100)
const columns = Object.keys(COLUMNS) as Column[]

describe('the order of the list', () => {
  it('opens as the map has it, highest pay first', () => expect(inOrder(near, HIGHEST_PAY)).toEqual(near))

  it('orders all schools by the selected column and leaves missing values last', () => {
    expect(near.some((program) => !hasPay(program))).toBe(true)
    for (const by of columns) {
      for (const up of [true, false]) {
        const list = inOrder(near, { by, up })
        expect(list.map((program) => program.id).toSorted()).toEqual(near.map((program) => program.id).toSorted())
        const given = list.map((program) => (by === 'name' ? shortName(program.name) : by === 'above' && program.compared === 0 ? null : program[by]))
        const missing = given.indexOf(null)
        const values = missing === -1 ? given : given.slice(0, missing)
        expect(given.slice(values.length).every((value) => value === null), `${by} ${up}`).toBe(true)
        const compare = (a: unknown, b: unknown) => (typeof a === 'string' ? a.localeCompare(String(b), 'en') : Number(a) - Number(b))
        expect(values, `${by} ${up}`).toEqual(values.toSorted((a, b) => (up ? compare(a, b) : compare(b, a))))
      }
    }
  })

  it('keeps nearby schools without earnings near the top when sorting by distance', () => {
    const here = measured(near, { ...MADISON, lat: 43.088, lon: -89.43 })
    const second = inOrder(here, { by: 'miles', up: true })[1]
    expect(second.name).toContain('Edgewood')
    expect(hasPay(second)).toBe(false)
  })

  it('turns around when a column is pressed again, and starts at the useful end', () => {
    expect(pressed(HIGHEST_PAY, 'year4')).toEqual({ by: 'year4', up: true })
    expect(pressed(HIGHEST_PAY, 'miles')).toEqual({ by: 'miles', up: true })
    expect(pressed({ by: 'miles', up: true }, 'miles')).toEqual({ by: 'miles', up: false })
    expect(pressed({ by: 'miles', up: true }, 'in_state')).toEqual({ by: 'in_state', up: false })
  })

  it('is read from its key, and from nothing else', () => {
    for (const by of columns) for (const up of [true, false]) expect(orderFrom(orderKey({ by, up }))).toEqual({ by, up })
    for (const key of [null, '', 'miles', 'miles-left', 'constructor-up', 'lat-up']) expect(orderFrom(key)).toBeNull()
  })

  it('is always one of the choices in the menu', () => {
    expect(menuOrders(HIGHEST_PAY).map(orderKey)).toEqual(['year4-down', 'year4-up', 'year1-down', 'year1-up', 'miles-up', 'miles-down', 'name-up', 'in_state-down'])
    expect(menuOrders({ by: 'year1', up: true })).toHaveLength(8)
  })

  it('has a last column that can show six figures, each with a name and an order', () => {
    expect(LAST).toEqual(['in_state', 'net', 'debt', 'debt_all', 'tuition_in', 'tuition_out'])
    for (const choice of LAST) expect([LAST_CHOICES[choice], COLUMNS[choice].name].every(Boolean)).toBe(true)
    // A cost says whether it is for one year or the whole degree, over its heading and in the menu. The share gives the years measured.
    expect(LAST_UNITS).toEqual({ in_state: '2019–20', net: 'A year', debt: 'Whole degree', debt_all: 'Whole degree', tuition_in: 'A year', tuition_out: 'A year' })
    for (const choice of LAST.filter((key) => key !== 'in_state')) expect(LAST_CHOICES[choice].endsWith(`, ${LAST_UNITS[choice]?.toLowerCase()}`)).toBe(LAST_UNITS[choice] !== null)
    expect([isLast('net'), isLast('year4'), isLast(null), isLast('constructor')]).toEqual([true, false, false, false])
    // A cost starts at the lowest, a share of graduates at the highest.
    expect(pressed(HIGHEST_PAY, 'net')).toEqual({ by: 'net', up: true })
    expect(menuOrders(HIGHEST_PAY, false, 'net').map(orderKey)).toContain('net-up')
    expect(menuOrders(HIGHEST_PAY, false, 'net').map(orderKey)).not.toContain('in_state-down')
  })

  it('goes back to highest pay when it is by a figure the last column does not show', () => {
    expect(orderFor({ by: 'net', up: true }, false, 'net')).toEqual({ by: 'net', up: true })
    expect(orderFor({ by: 'net', up: true }, false, 'debt')).toEqual(HIGHEST_PAY)
    expect(orderFor({ by: 'in_state', up: false }, false, 'net')).toEqual(HIGHEST_PAY)
    expect(orderFor({ by: 'in_state', up: false }, false)).toEqual({ by: 'in_state', up: false })
    expect(orderFor({ by: 'year1', up: true }, false, 'net')).toEqual({ by: 'year1', up: true })
  })

  it('sorts by the tuition and net price of costs.json, which every school near Madison has', () => {
    const madison = near.find((program) => program.id === '240444')!
    // The debt of the major's graduates, and beside it that of all the school's graduates.
    expect([madison.tuition_in, madison.tuition_out, madison.net, madison.debt, madison.debt_all]).toEqual([12166, 44191, 16600, 19500, 18375])
    expect(inOrder(near, { by: 'tuition_out', up: true }).filter((program) => program.year4 !== null && program.tuition_out != null).map((program) => program.tuition_out)).toEqual(
      near.filter((program) => program.year4 !== null && program.tuition_out != null).map((program) => program.tuition_out!).toSorted((a, b) => a - b),
    )
    // Without the file a school has no cost, and the order by one leaves the list as it was.
    const bare = within(measured(programsOf(payOf('accounting'), schools), MADISON), 100)
    expect(bare[0].net).toBeUndefined()
    expect(inOrder(bare, { by: 'net', up: true }).map((program) => program.id).toSorted()).toEqual(bare.map((program) => program.id).toSorted())
  })
})
