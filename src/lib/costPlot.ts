import type { Major } from '../data/types'
import { COSTS } from './explore'
import { type Scale } from './pay'
import type { Near } from './programs'

export const AXES = [...COSTS, 'debt'] as const
export type CostAxis = (typeof AXES)[number]
export type PayYear = 'year4' | 'year1'

/** Use one year when a major has no four-year cohort. Never change the year per dot or per filter. */
export const earningsYear = (major: Major | null, choice: PayYear | 'auto' = 'auto'): PayYear =>
  choice !== 'auto' ? choice : major?.with_pay === 0 && major.with_pay1 > 0 ? 'year1' : 'year4'

export const PRICE_LABEL: Record<CostAxis, string> = {
  net: 'Annual net price',
  tuition_in: 'Annual in-state tuition',
  tuition_out: 'Annual out-of-state tuition',
  debt: 'Degree debt, this major',
  debt_all: 'Degree debt, all majors',
}

export const PRICE_NOTE: Record<CostAxis, string> = {
  net: 'Average price after grants for students with federal aid. Public schools count in-state students only.',
  tuition_in: 'Published tuition and fees for one year before aid, for in-state students.',
  tuition_out: 'Published tuition and fees for one year before aid, for out-of-state students.',
  debt: 'Median federal loans for the whole degree among borrowers who graduated in this major.',
  debt_all: 'Median federal loans for the whole degree among borrowers who graduated in any major.',
}

export const readAxis = (value: string | null): CostAxis => AXES.find((key) => key === value) ?? 'net'

export interface Pair {
  school: Near
  cost: number
  pay: number
}

/** Use the same pairs for marks, coverage, keyboard navigation and the CSV. A reported $0 is a point. */
export function pairsOf(schools: readonly Near[], axis: CostAxis, year: PayYear): Pair[] {
  return schools.flatMap((school) => {
    const cost = school[axis]
    const pay = school[year]
    return cost == null || pay === null ? [] : [{ school, cost: Math.max(0, cost), pay }]
  }).toSorted((a, b) => a.cost - b.cost || b.pay - a.pay || a.school.name.localeCompare(b.school.name))
}

/** A few round ticks in thousands of dollars, even for a single school or identical values. */
export function plotScale(values: readonly number[], steps: number): Scale {
  const min = values.length ? Math.min(...values) / 1000 : 0
  const max = values.length ? Math.max(...values) / 1000 : 0
  const span = Math.max(10, max - min)
  const by = [2, 5, 10, 15, 20, 25, 50, 75, 100, 150, 200].find((step) => span <= steps * step) ?? 500
  const low = Math.max(0, Math.floor((max + min - span) / (2 * by)) * by)
  const high = Math.max(low + 2 * by, Math.ceil(max / by) * by)
  const ticks = Array.from({ length: 1 + Math.round((high - low) / by) }, (_, i) => low + i * by)
  return { low, high, ticks }
}

export interface PlotPoint extends Pair {
  x: number
  y: number
}

/** Screen-space distance keeps the target usable on any viewport and at any zoom. */
export function nearbyPoints(points: readonly PlotPoint[], x: number, y: number, radius = 12): PlotPoint[] {
  const nearby: { point: PlotPoint; distance: number }[] = []
  for (const point of points) {
    const distance = (point.x - x) ** 2 + (point.y - y) ** 2
    if (distance <= radius ** 2) nearby.push({ point, distance })
  }
  return nearby.sort((a, b) => a.distance - b.distance).map(({ point }) => point)
}

export const MAX_ZOOM = 16

/** Keep a zoomed axis inside the full chart. Center is in dollars, axis labels in thousands. */
export function zoomScale(full: Scale, factor: number, center: number, steps: number): Scale {
  if (factor <= 1) return full
  const span = (full.high - full.low) / Math.min(factor, MAX_ZOOM)
  const low = Math.max(full.low, Math.min(full.high - span, center / 1000 - span / 2))
  const high = low + span
  const unit = 10 ** Math.floor(Math.log10(span / steps))
  const step = [1, 2, 2.5, 5, 10].find((n) => n * unit * steps >= span)! * unit
  const ticks: number[] = []
  for (let i = Math.ceil(low / step); i <= Math.floor(high / step); i++) ticks.push(Number((i * step).toFixed(3)))
  return { low, high, ticks }
}
