import type { Areas, Place, School, Town } from '../data/types'
import { milesBetween, type Point } from './geo'
import { plain, wordsOf } from './words'

/** A place with the code of its metro area, when it is in one. */
export const inArea = (place: Place, area: number): Place => (area ? { ...place, area } : place)

const placeOf = (town: Town): Place => inArea({ label: `${town.name}, ${town.state}`, lat: town.lat, lon: town.lon }, town.area)

/** "St. Paul" and "Saint Paul" are one name, and so are "La Crosse" and "LaCrosse". */
const key = (name: string): string =>
  wordsOf(name)
    .map((word) => ({ st: 'saint', ft: 'fort', mt: 'mount' })[word] ?? word)
    .join('')

/**
 * The towns whose name starts with what was typed, with a state after it or not:
 * "la cros", "madison wi", "Portland, Oregon". A name typed in full comes first, then
 * towns with more colleges, then larger ones, which is the order of the file.
 */
export function findTowns(towns: readonly Town[], schools: Iterable<School>, states: Record<string, { name: string }>, typed: string, most = 8): Place[] {
  const colleges = new Map<string, number>()
  for (const school of schools) {
    const town = `${key(school.city)},${school.state}`
    colleges.set(town, (colleges.get(town) ?? 0) + 1)
  }
  const search = (name: string, state: (code: string) => boolean): Town[] => {
    const start = key(name)
    if (!start) return []
    return towns.filter((town) => state(town.state) && key(town.name).startsWith(start))
  }
  const score = (town: Town, name: string): number => (key(town.name) === key(name) ? 1000 : 0) + (colleges.get(`${key(town.name)},${town.state}`) ?? 0)
  const order = (found: Town[], name: string): Place[] =>
    found
      .map((town) => ({ town, score: score(town, name) }))
      .toSorted((a, b) => b.score - a.score)
      .slice(0, most)
      .map(({ town }) => placeOf(town))

  // The last words may be a state. A comma says where the name ends.
  const cuts: [string, string][] = []
  const comma = typed.indexOf(',')
  if (comma !== -1) cuts.push([typed.slice(0, comma), typed.slice(comma + 1)])
  else {
    const words = typed.trim().split(/\s+/)
    for (let last = 1; last <= Math.min(3, words.length - 1); last++) cuts.push([words.slice(0, -last).join(' '), words.slice(-last).join(' ')])
  }
  const whole = comma === -1 ? search(typed, () => true) : []
  const withState = cuts.flatMap(([name, rest]) => {
    const state = plain(rest).trim()
    if (!state) return search(name, () => true).map((town) => ({ town, name }))
    // After a comma a state can be half typed. Without one, only a whole code or name is a state.
    const isState = (code: string): boolean => {
      const full = plain(states[code]?.name ?? '')
      return comma === -1 ? code.toLowerCase() === state || full === state : code.toLowerCase().startsWith(state) || full.startsWith(state)
    }
    return search(name, isState).map((town) => ({ town, name }))
  })
  const places = [...order(withState.map(({ town }) => town), withState[0]?.name ?? ''), ...order(whole, typed)]
  return places.filter((place, i) => places.findIndex((other) => other.label === place.label) === i).slice(0, most)
}

/** Farther than this from every town is the sea, or another country. */
const NEAR_A_TOWN = 100

/** A spot on the map as a place: the spot itself, with the name and the metro area of the nearest town. Null far from any. */
export function placeAt(towns: readonly Town[], spot: Point): Place | null {
  let best: Town | null = null
  let least = NEAR_A_TOWN
  for (const town of towns) {
    const miles = milesBetween(spot, town)
    if (miles < least) [best, least] = [town, miles]
  }
  const round = (degrees: number): number => Math.round(degrees * 1000) / 1000
  return best && { ...placeOf(best), lat: round(spot.lat), lon: round(spot.lon) }
}

/** The town part of a label: "La Crosse" of "La Crosse, WI". */
export const townOf = (place: Place): string => place.label.replace(/, [A-Z]{2}$/, '')

/** The state code at the end of a label. */
export const stateOf = (place: Place): string => /, ([A-Z]{2})$/.exec(place.label)?.[1] ?? ''

/** The metro area of a place. A link can name any area, so one counts only when it reaches into the place's state. */
export function areaOf(place: Place, areas: Areas): Areas['areas'][string] | null {
  const area = place.area === undefined ? undefined : areas.areas[place.area]
  return area?.states.includes(stateOf(place)) ? area : null
}
