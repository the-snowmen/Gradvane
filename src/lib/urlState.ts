// What is on the screen, kept in the address, so a link opens the same view.

import type { Place } from '../data/types'
import { DISTANCE } from './programs'

export interface AppState {
  major: string
  from: Place
  miles: number
  view: 'near' | 'rate'
  school: string | null
}

/** What the page opens on. The point is the one the town list has for La Crosse. */
export const START: AppState = {
  major: 'accounting',
  from: { label: 'La Crosse, WI', lat: 43.825, lon: -91.225 },
  miles: 100,
  view: 'near',
  school: null,
}

export function writeState(state: AppState): string {
  const out = new URLSearchParams({ major: state.major, from: state.from.label, at: `${state.from.lat},${state.from.lon}`, miles: String(state.miles) })
  if (state.view !== 'near') out.set('view', state.view)
  if (state.school) out.set('school', state.school)
  return `#${out}`
}

/** Anything missing or wrong in the address is what the page opens on. */
export function readState(hash: string): AppState {
  const given = new URLSearchParams(hash.replace(/^#/, ''))
  const miles = Number(given.get('miles'))
  const at = /^(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/.exec(given.get('at') ?? '')
  const label = given.get('from') ?? ''
  const [lat, lon] = [Number(at?.[1]), Number(at?.[2])]
  const goodPlace = at !== null && /^.{1,60}, [A-Z]{2}$/.test(label) && Math.abs(lat) <= 80 && Math.abs(lon) <= 180
  return {
    major: /^[a-z0-9-]{1,120}$/.test(given.get('major') ?? '') ? given.get('major')! : START.major,
    from: goodPlace ? { label, lat, lon } : START.from,
    miles: miles >= DISTANCE.low && miles <= DISTANCE.high && miles % DISTANCE.step === 0 ? miles : START.miles,
    view: given.get('view') === 'rate' ? 'rate' : 'near',
    school: /^\d{6,8}$/.test(given.get('school') ?? '') ? given.get('school') : null,
  }
}
