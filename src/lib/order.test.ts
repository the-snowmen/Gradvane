import { describe, expect, it } from 'vitest'

import { payOf, schools } from '../data/files'
import { COLUMNS, HIGHEST_PAY, inOrder, menuOrders, orderFrom, orderKey, pressed, type Column } from './order'
import { measured, programsOf, shortName, within } from './programs'

const MADISON = { label: 'Madison, WI', lat: 43.08, lon: -89.39 }
const near = within(measured(programsOf(payOf('accounting'), schools), MADISON), 100)
const columns = Object.keys(COLUMNS) as Column[]

describe('the order of the list', () => {
  it('opens as the map has it, highest pay first', () => expect(inOrder(near, HIGHEST_PAY)).toEqual(near))

  it('has every school in every order, with those that show no pay last', () => {
    expect(near.some((program) => program.year4 === null)).toBe(true)
    for (const by of columns) {
      for (const up of [true, false]) {
        const list = inOrder(near, { by, up })
        expect(list.map((program) => program.id).toSorted()).toEqual(near.map((program) => program.id).toSorted())
        const firstWithout = list.findIndex((program) => program.year4 === null)
        expect(list.slice(firstWithout).every((program) => program.year4 === null), `${by} ${up}`).toBe(true)
        // Of the schools with pay, the ones without a figure in this column come last too.
        const given = list.slice(0, firstWithout).map((program) => (by === 'name' ? shortName(program.name) : program[by]))
        const missing = given.indexOf(null)
        const values = missing === -1 ? given : given.slice(0, missing)
        expect(given.slice(values.length).every((value) => value === null), `${by} ${up}`).toBe(true)
        const compare = (a: unknown, b: unknown) => (typeof a === 'string' ? a.localeCompare(String(b), 'en') : Number(a) - Number(b))
        expect(values, `${by} ${up}`).toEqual(values.toSorted((a, b) => (up ? compare(a, b) : compare(b, a))))
      }
    }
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
    expect(menuOrders(HIGHEST_PAY)).toHaveLength(6)
    expect(menuOrders({ by: 'year1', up: true })).toHaveLength(7)
  })
})
