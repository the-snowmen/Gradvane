// What is on the screen, kept in the address, so a link opens the same view.

import type { Place } from '../data/types'
import { readAxis, type CostAxis, type PayYear } from './costPlot'
import { CONDITIONS, readLimits, readMetric, type Limits, type Metric } from './explore'
import { HIGHEST_PAY, isLast, orderFrom, orderKey, type Last, type Order } from './order'
import { DISTANCE, WHOLE_US } from './programs'
import { isMeasure, type Measure } from './spread'

export const MAX_COMPARE = 4

export interface AppState {
  limits: Limits
  metric: Metric
  compare: string[]
  comparing: boolean
  /** An open comparison of a single school's majors. Null when closed. */
  majorTable: string[] | null
  major: string
  /** Null for the whole US. */
  from: Place | null
  /** WHOLE_US for every school, even with a place. */
  miles: number
  /** The list of schools, colleges by admission rate, the page of one school, or a page about the app itself. */
  view: 'near' | 'rate' | 'cost' | 'school' | 'about' | 'data' | 'credits'
  school: string | null
  /** State or territory selected in the school finder. */
  focus: string | null
  /** One of the four pay ranges in the map key. */
  band: number | null
  order: Order
  /** What the last column of the list shows. */
  last: Last
  /** Whether schools that show no pay are left out of the list and the map. Null for the default: left out in the whole US. */
  hide: boolean | null
  /** What the chart over the list measures. */
  spread: Measure
  costAxis: CostAxis
  costYear: PayYear | 'auto'
}

/** What the page opens on: the whole US. */
export const START: AppState = {
  limits: {},
  metric: 'pay',
  compare: [],
  comparing: false,
  majorTable: null,
  major: 'accounting',
  from: null,
  miles: 100,
  view: 'near',
  school: null,
  focus: null,
  band: null,
  order: HIGHEST_PAY,
  last: 'in_state',
  hide: null,
  spread: 'year4',
  costAxis: 'net',
  costYear: 'auto',
}

/** Whether every school in the US is listed. */
export const isWhole = ({ from, miles }: Pick<AppState, 'from' | 'miles'>): boolean => from === null || miles === WHOLE_US

/** Whether schools without pay are left out. */
export const hides = (state: AppState): boolean => state.hide ?? isWhole(state)

export function writeState(state: AppState): string {
  const out = new URLSearchParams({ major: state.major })
  if (state.metric !== START.metric) out.set('map', state.metric)
  for (const key of CONDITIONS) if (state.limits[key] !== undefined) out.set(key, String(state.limits[key]))
  if (state.compare.length) {
    out.set('compare', state.compare.join(','))
    if (state.comparing) out.set('table', 'open')
  }
  if (state.from) {
    out.set('from', state.from.label)
    out.set('at', `${state.from.lat},${state.from.lon}`)
    if (state.from.area) out.set('area', String(state.from.area))
    out.set('miles', String(state.miles))
  }
  if (state.view !== 'near') out.set('view', state.view)
  if (state.focus) out.set('state', state.focus)
  if (state.band) out.set('pay', String(state.band))
  if (state.school) out.set('school', state.school)
  if (state.school && state.view === 'school' && state.majorTable?.length) out.set('majors', state.majorTable.join(','))
  if (orderKey(state.order) !== orderKey(HIGHEST_PAY)) out.set('sort', orderKey(state.order))
  if (state.last !== START.last) out.set('last', state.last)
  if (state.hide !== null) out.set('nopay', state.hide ? 'hide' : 'show')
  if (state.spread !== START.spread) out.set('spread', state.spread)
  if (state.costAxis !== START.costAxis) out.set('cost', state.costAxis)
  if (state.costYear !== 'auto') out.set('earnings', state.costYear === 'year1' ? '1' : '4')
  return `#${out}`
}

/** Anything missing or wrong in the address is what the page opens on. */
export function readState(hash: string): AppState {
  const given = new URLSearchParams(hash.replace(/^#/, ''))
  const compare = [...new Set((given.get('compare') ?? '').split(',').filter((id) => /^\d{6,8}$/.test(id)))].slice(0, MAX_COMPARE)
  const miles = Number(given.get('miles'))
  const view = given.get('view')
  const school = /^\d{6,8}$/.test(given.get('school') ?? '') ? given.get('school') : null
  const majors = [...new Set((given.get('majors') ?? '').split(',').filter((id) => /^[a-z0-9-]{1,120}$/.test(id)))].slice(0, MAX_COMPARE)
  const majorTable = view === 'school' && school && majors.length ? majors : null
  const focus = given.get('state')
  const band = given.get('pay')
  const at = /^(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/.exec(given.get('at') ?? '')
  const label = given.get('from') ?? ''
  const [lat, lon] = [Number(at?.[1]), Number(at?.[2])]
  const goodPlace = at !== null && /^.{1,60}, [A-Z]{2}$/.test(label) && Math.abs(lat) <= 80 && Math.abs(lon) <= 180
  return {
    limits: readLimits(given),
    metric: readMetric(given.get('map')),
    compare,
    comparing: !majorTable && compare.length > 0 && given.get('table') === 'open',
    majorTable,
    major: /^[a-z0-9-]{1,120}$/.test(given.get('major') ?? '') ? given.get('major')! : START.major,
    from: goodPlace ? { label, lat, lon, ...(/^[1-9]\d{4}$/.test(given.get('area') ?? '') && { area: Number(given.get('area')) }) } : START.from,
    miles: miles >= DISTANCE.low && miles <= WHOLE_US && miles % DISTANCE.step === 0 ? miles : START.miles,
    costAxis: readAxis(given.get('cost')),
    costYear: given.get('earnings') === '1' ? 'year1' : given.get('earnings') === '4' ? 'year4' : 'auto',
    view: view === 'cost' || view === 'rate' || view === 'about' || view === 'data' || view === 'credits' ? view : view === 'school' && school ? 'school' : 'near',
    focus: focus && /^[A-Z]{2}$/.test(focus) ? focus : null,
    band: band && /^[1-4]$/.test(band) ? Number(band) : null,
    school,
    order: orderFrom(given.get('sort')) ?? HIGHEST_PAY,
    last: isLast(given.get('last')) ? (given.get('last') as Last) : START.last,
    hide: given.get('nopay') === 'hide' ? true : given.get('nopay') === 'show' ? false : null,
    spread: isMeasure(given.get('spread')) ? (given.get('spread') as Measure) : START.spread,
  }
}
