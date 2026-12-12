import { COSTS, LABELS, meetsLimit, withinBudget, type Cost, type Limits } from './explore'
import { RANGES, dollars, money, stepOf } from './pay'
import { DISTANCE, WHOLE_US, hasFigure, inRadius, type Near } from './programs'

/** Applied to the same schools for the list, finder and previews. A null radius is the whole US. */
export interface Filters {
  all: boolean
  miles: number | null
  focus: string | null
  band: number | null
  hide: boolean
  limits: Limits
}

type Blocker = Cost | 'band' | 'hide' | 'focus' | 'miles'
type Changes = Partial<Omit<Filters, 'all' | 'miles'>> & { miles?: number }

const inBand = (school: Near, band: number | null) => band === null || (school.year4 !== null && stepOf(school.year4) === band)
const reported = (school: Near, filters: Filters) => !filters.hide || hasFigure(school, filters.all)

/** The map keeps out-of-state matches dimmed. They count when previewing a different state. */
export function onMap(school: Near, filters: Filters) {
  return inRadius(school, filters.miles) && inBand(school, filters.band) && reported(school, filters) && withinBudget(school, filters.limits)
}

export function inList(school: Near, filters: Filters) {
  return (!filters.focus || school.state === filters.focus) && onMap(school, filters)
}

export function blockers(school: Near, filters: Filters): Blocker[] {
  const keys: Blocker[] = []
  if (!inBand(school, filters.band)) keys.push('band')
  for (const key of COSTS) if (!meetsLimit(school, key, filters.limits)) keys.push(key)
  if (!reported(school, filters)) keys.push('hide')
  if (filters.focus && school.state !== filters.focus) keys.push('focus')
  if (!inRadius(school, filters.miles)) keys.push('miles')
  return keys
}

const reach = (school: Near) => Math.min(WHOLE_US, Math.ceil((school.miles ?? Infinity) / DISTANCE.step) * DISTANCE.step)

/** Preserve unrelated limits. Going nationwide would otherwise silently enable "Reported pay only". */
function relax(keys: Blocker[], filters: Filters, distance: number): Changes {
  const changes: Changes = {}
  for (const key of keys) {
    if (key === 'band' || key === 'focus') changes[key] = null
    else if (key === 'hide') changes.hide = false
    else if (key === 'miles') {
      changes.miles = distance
      if (distance === WHOLE_US && !filters.hide) changes.hide = false
    } else {
      changes.limits ??= { ...filters.limits }
      delete changes.limits[key]
    }
  }
  return changes
}

function action(key: Blocker, filters: Filters, focusName: string | null, distance: number) {
  switch (key) {
    case 'band': return 'Remove the pay range'
    case 'hide': return filters.all ? 'Include schools without comparable majors' : 'Include schools without pay'
    case 'focus': return `Remove the ${focusName} filter`
    case 'miles': return distance === WHOLE_US ? 'Search the whole US' : `Expand to ${distance} miles`
    default: return `Remove the ${LABELS[key].toLowerCase()} limit`
  }
}

function reason(key: Blocker, school: Near, filters: Filters, focusName: string | null) {
  switch (key) {
    case 'band': {
      const range = RANGES.find(({ step }) => step === filters.band)?.name
      return school.year4 === null ? 'No four-year pay for the selected range' : `Four-year pay of ${money(school.year4)} is outside “${range}”`
    }
    case 'hide': return filters.all ? 'No majors with a US comparison' : 'No pay reported for either year'
    case 'focus': return `Outside ${focusName}`
    case 'miles': return `Beyond the ${filters.miles}-mile radius`
    default: {
      const value = school[key]
      return value == null ? `No figure for ${LABELS[key].toLowerCase()}` : `${LABELS[key]} of ${dollars(value)} exceeds ${dollars(filters.limits[key]!)}`
    }
  }
}

export function explain(school: Near, filters: Filters, focusName: string | null) {
  const keys = blockers(school, filters)
  const distance = reach(school)
  return {
    reasons: keys.map((key) => ({ key, why: reason(key, school, filters, focusName), action: action(key, filters, focusName, distance) })),
    changes: relax(keys, filters, distance),
  }
}

/** Find the fewest changes that actually produce results, including combinations when one isn't enough. */
export function suggestions(schools: readonly Near[], filters: Filters, focusName: string | null) {
  const options = new Map<string, { keys: Blocker[]; distance: number }>()
  let fewest = Infinity
  for (const school of schools) {
    const keys = blockers(school, filters)
    if (!keys.length) return []
    if (keys.length > fewest) continue
    if (keys.length < fewest) options.clear()
    fewest = keys.length
    const id = keys.join()
    const distance = Math.min(options.get(id)?.distance ?? Infinity, reach(school))
    options.set(id, { keys, distance })
  }
  return [...options.values()].map(({ keys, distance }) => {
    const changes = relax(keys, filters, distance)
    const next = { ...filters, ...changes }
    if (next.miles === WHOLE_US) next.miles = null
    const count = schools.filter((one) => inList(one, next)).length
    const actions = keys.map((key) => action(key, filters, focusName, distance))
    return { changes, actions, count }
  }).filter(({ count }) => count > 0)
    // Prefer keeping the chosen place. Then show the changes that recover the most schools.
    .sort((a, b) => Number('focus' in a.changes || 'miles' in a.changes) - Number('focus' in b.changes || 'miles' in b.changes) || b.count - a.count)
    .slice(0, 3)
}
