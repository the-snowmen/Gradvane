// The order of the list: which column, and which end first.

import { shortName, type Near } from './programs'

export type Column = 'name' | 'miles' | 'state' | 'year1' | 'year4' | 'in_state'

export interface Order {
  by: Column
  /** From low to high, or from A to Z. */
  up: boolean
}

export const HIGHEST_PAY: Order = { by: 'year4', up: false }

/** For each column: its name, what each order is called, and whether a first press goes up. */
export const COLUMNS: Record<Column, { name: string; up: string; down: string; first: 'up' | 'down' }> = {
  name: { name: 'School', up: 'Name, A to Z', down: 'Name, Z to A', first: 'up' },
  miles: { name: 'Miles', up: 'Nearest', down: 'Farthest', first: 'up' },
  state: { name: 'State', up: 'State, A to Z', down: 'State, Z to A', first: 'up' },
  year1: { name: '1 year out', up: 'Lowest pay, 1 year out', down: 'Highest pay, 1 year out', first: 'down' },
  year4: { name: '4 years out', up: 'Lowest pay', down: 'Highest pay', first: 'down' },
  in_state: { name: 'Work in state', up: 'Fewest work in state', down: 'Most work in state', first: 'down' },
}

export const orderName = ({ by, up }: Order): string => COLUMNS[by][up ? 'up' : 'down']

/** The order after a column's name is pressed: by that column, or turned around if it already is. */
export const pressed = (now: Order, by: Column): Order => (now.by === by ? { by, up: !now.up } : { by, up: COLUMNS[by].first === 'up' })

export const orderKey = ({ by, up }: Order): string => `${by}-${up ? 'up' : 'down'}`

export function orderFrom(key: string | null): Order | null {
  const found = /^([a-z0-9_]+)-(up|down)$/.exec(key ?? '')
  return found && Object.hasOwn(COLUMNS, found[1]) ? { by: found[1] as Column, up: found[2] === 'up' } : null
}

/** The order the list is in: one by distance means nothing without a place, and one by state nothing near a place. */
export const orderFor = (order: Order, whole: boolean): Order => (order.by === (whole ? 'miles' : 'state') ? HIGHEST_PAY : order)

/** The orders the menu on a phone offers. One that a link brought along is added to them. */
export function menuOrders(now: Order, whole = false): Order[] {
  const offered = ['year4-down', 'year4-up', ...(whole ? ['state-up'] : ['miles-up', 'miles-down']), 'name-up', 'in_state-down'].map((key) => orderFrom(key)!)
  return offered.some((order) => orderKey(order) === orderKey(now)) ? offered : [...offered, now]
}

/**
 * The schools in an order. Whichever it is, schools that show no pay come last, and before
 * them the ones without a figure in that column. Ties go to the nearer school.
 */
export function inOrder(near: readonly Near[], { by, up }: Order): Near[] {
  const value = (program: Near): number | string | null =>
    // What the list shows as 1 year out: nothing for a school that shows no pay 4 years out.
    by === 'name' ? shortName(program.name) : by === 'year1' && program.year4 === null ? null : program[by]
  return near
    .map((program) => ({ program, at: value(program) }))
    .toSorted((a, b) => {
      const missing = Number(a.program.year4 === null) - Number(b.program.year4 === null) || Number(a.at === null) - Number(b.at === null)
      if (missing) return missing
      const compared = typeof a.at === 'string' ? a.at.localeCompare(String(b.at), 'en') : Number(a.at) - Number(b.at)
      return (up ? compared : -compared) || (a.program.miles ?? 0) - (b.program.miles ?? 0) || (b.program.year4 ?? 0) - (a.program.year4 ?? 0)
    })
    .map(({ program }) => program)
}
