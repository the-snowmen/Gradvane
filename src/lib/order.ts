// The order of the list: which column, and which end first.

import { shortName, type Near } from './programs'

/** What the last column of the list can show. */
export const LAST = ['in_state', 'net', 'debt', 'debt_all', 'tuition_in', 'tuition_out'] as const
export type Last = (typeof LAST)[number]
export const isLast = (column: string | null): column is Last => (LAST as readonly string[]).includes(column ?? '')

/** What the menu of the last column calls each choice. A cost says whether it is for one year or the whole degree. */
export const LAST_CHOICES: Readonly<Record<Last, string>> = {
  in_state: 'Work in state',
  net: 'Net price, a year',
  debt: 'Debt for this major, whole degree',
  debt_all: 'Debt, all majors, whole degree',
  tuition_in: 'Tuition, in state, a year',
  tuition_out: 'Tuition, out of state, a year',
}

/** What the heading of the last column says over its name: what the figure is for. Null for a share, which is for neither. */
export const LAST_UNITS: Readonly<Record<Last, string | null>> = {
  in_state: null,
  net: 'A year',
  debt: 'Whole degree',
  debt_all: 'Whole degree',
  tuition_in: 'A year',
  tuition_out: 'A year',
}

/** What the last column can show when no major is picked: the figures that are of the whole school. */
export const LAST_FOR_ALL: readonly Last[] = ['net', 'debt_all', 'tuition_in', 'tuition_out']

/** What the last column shows: with all majors, the net price in place of a figure of one major. */
export const lastFor = (last: Last, all: boolean): Last => (all && !LAST_FOR_ALL.includes(last) ? 'net' : last)

/** `above` and `majors` are the columns of the list of all majors. */
export type Column = 'name' | 'miles' | 'state' | 'year1' | 'year4' | 'above' | 'majors' | Last

export interface Order {
  by: Column
  /** From low to high, or from A to Z. */
  up: boolean
}

export const HIGHEST_PAY: Order = { by: 'year4', up: false }
/** What the list of all majors starts in. */
export const MOST_ABOVE: Order = { by: 'above', up: false }

/** For each column: its name, what each order is called, and whether a first press goes up. */
export const COLUMNS: Record<Column, { name: string; up: string; down: string; first: 'up' | 'down' }> = {
  name: { name: 'School', up: 'Name, A to Z', down: 'Name, Z to A', first: 'up' },
  miles: { name: 'Miles', up: 'Nearest', down: 'Farthest', first: 'up' },
  state: { name: 'State', up: 'State, A to Z', down: 'State, Z to A', first: 'up' },
  year1: { name: '1 year out', up: 'Lowest pay, 1 year out', down: 'Highest pay, 1 year out', first: 'down' },
  year4: { name: '4 years out', up: 'Lowest pay', down: 'Highest pay', first: 'down' },
  above: { name: 'Above US median', up: 'Fewest above the US median', down: 'Most above the US median', first: 'down' },
  majors: { name: 'Majors', up: 'Fewest majors', down: 'Most majors', first: 'down' },
  in_state: { name: 'Work in state', up: 'Fewest work in state', down: 'Most work in state', first: 'down' },
  net: { name: 'Net price', up: 'Lowest net price', down: 'Highest net price', first: 'up' },
  debt: { name: 'Debt, this major', up: 'Lowest debt for this major', down: 'Highest debt for this major', first: 'up' },
  debt_all: { name: 'Debt, all majors', up: 'Lowest debt, all majors', down: 'Highest debt, all majors', first: 'up' },
  tuition_in: { name: 'In-state tuition', up: 'Lowest in-state tuition', down: 'Highest in-state tuition', first: 'up' },
  tuition_out: { name: 'Out-of-state tuition', up: 'Lowest out-of-state tuition', down: 'Highest out-of-state tuition', first: 'up' },
}

export const orderName = ({ by, up }: Order): string => COLUMNS[by][up ? 'up' : 'down']

/** The order after a column's name is pressed: by that column, or turned around if it already is. */
export const pressed = (now: Order, by: Column): Order => (now.by === by ? { by, up: !now.up } : { by, up: COLUMNS[by].first === 'up' })

export const orderKey = ({ by, up }: Order): string => `${by}-${up ? 'up' : 'down'}`

export function orderFrom(key: string | null): Order | null {
  const found = /^([a-z0-9_]+)-(up|down)$/.exec(key ?? '')
  return found && Object.hasOwn(COLUMNS, found[1]) ? { by: found[1] as Column, up: found[2] === 'up' } : null
}

/** The columns only one of the two lists has: pay of a major, or the counts of all majors. */
const OF_A_MAJOR: readonly Column[] = ['year1', 'year4']
const OF_ALL: readonly Column[] = ['above', 'majors']

/**
 * The order the list is in: one by distance means nothing without a place, one by state
 * nothing near a place, and one by a figure the list does not show cannot be seen. `all` is
 * the list of all majors, which has no pay to sort by.
 */
export const orderFor = (order: Order, whole: boolean, last: Last = 'in_state', all = false): Order =>
  order.by === (whole ? 'miles' : 'state') || (isLast(order.by) && order.by !== last) || (all ? OF_A_MAJOR : OF_ALL).includes(order.by) ? (all ? MOST_ABOVE : HIGHEST_PAY) : order

/** The orders the menu on a phone offers. One that a link brought along is added to them. */
export function menuOrders(now: Order, whole = false, last: Last = 'in_state', all = false): Order[] {
  const first = all ? ['above-down', 'above-up'] : ['year4-down', 'year4-up']
  const offered = [...first, ...(whole ? ['state-up'] : ['miles-up', 'miles-down']), 'name-up', `${last}-${COLUMNS[last].first}`].map((key) => orderFrom(key)!)
  return offered.some((order) => orderKey(order) === orderKey(now)) ? offered : [...offered, now]
}

/**
 * The schools in an order. Whichever it is, schools that show no pay come last, and before
 * them the ones without a figure in that column. Ties go to the nearer school.
 */
export function inOrder(near: readonly Near[], { by, up }: Order): Near[] {
  const value = (program: Near): number | string | null =>
    // What the list shows as 1 year out: nothing for a school that shows no pay 4 years out.
    by === 'name'
      ? shortName(program.name)
      : by === 'year1' && program.year4 === null
        ? null
        : // A school with no major to compare has no count, not a count of none.
          by === 'above' && program.compared === 0
          ? null
          : (program[by] ?? null)
  return near
    .map((program) => ({ program, at: value(program) }))
    .toSorted((a, b) => {
      const missing = Number(a.program.year4 === null) - Number(b.program.year4 === null) || Number(a.at === null) - Number(b.at === null)
      if (missing) return missing
      const compared = typeof a.at === 'string' ? a.at.localeCompare(String(b.at), 'en') : Number(a.at) - Number(b.at)
      // The same count of majors above the median says more where more majors were compared.
      const more = by === 'above' ? b.program.compared - a.program.compared : 0
      return (up ? compared : -compared) || more || (a.program.miles ?? 0) - (b.program.miles ?? 0) || (b.program.year4 ?? 0) - (a.program.year4 ?? 0)
    })
    .map(({ program }) => program)
}
