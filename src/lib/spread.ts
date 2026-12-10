// How the schools of a major spread: bars that count schools, and a dot for each school in the list.

import type { Near } from './programs'

/** What the chart can measure. */
export const MEASURES = ['year4', 'year1', 'admits'] as const
export type Measure = (typeof MEASURES)[number]
export const isMeasure = (given: string | null): given is Measure => (MEASURES as readonly string[]).includes(given ?? '')

/** What the switch over the chart calls each one. */
export const MEASURE_NAMES: Readonly<Record<Measure, string>> = {
  year4: '4 years out',
  year1: '1 year out',
  admits: 'Admission rate',
}

/**
 * What a school has for a measure. Null when it has none. As in the list, a school that
 * shows no pay 4 years out shows none 1 year out. Which schools count for the admission
 * rate is the caller's rule: the admission view's.
 */
export const valueOf = (program: Near, measure: Measure): number | null =>
  program.year4 === null ? null : measure === 'year4' ? program.year4 : measure === 'year1' ? program.year1 : program.admits

/** A scale with bars of one width, and the values to write on it. */
export interface Bars {
  low: number
  high: number
  /** The width of a bar. */
  step: number
  ticks: number[]
}

/** A bar of pay is $5,000 wide. */
const PAY_STEP = 5000

/**
 * The scale of pay. It is the same for 1 and 4 years out, so the switch shows how far pay
 * moves. Null when no school shows pay.
 */
export function payBars(programs: readonly Near[]): Bars | null {
  const pays = programs.flatMap((program) => (program.year4 === null ? [] : [program.year4, program.year1 ?? program.year4]))
  if (pays.length === 0) return null
  const low = Math.floor(Math.min(...pays) / PAY_STEP) * PAY_STEP
  // At least four bars, and the highest pay inside the last one.
  const high = Math.max((Math.floor(Math.max(...pays) / PAY_STEP) + 1) * PAY_STEP, low + 4 * PAY_STEP)
  const by = [5000, 10000, 20000, 25000, 50000].find((size) => (high - low) / size <= 7) ?? 100000
  const ticks: number[] = []
  for (let tick = Math.ceil((low + 1) / by) * by; tick < high; tick += by) ticks.push(tick)
  return { low, high, step: PAY_STEP, ticks }
}

/** The scale of the share of applicants admitted: every school has the same one, in bars 5 points wide. */
export const ADMITS_BARS: Bars = { low: 0, high: 1, step: 0.05, ticks: [0, 0.2, 0.4, 0.6, 0.8, 1] }

/** How many values each bar holds. One at the top of the scale is in the last bar. */
export function counts(values: readonly number[], { low, high, step }: Bars): number[] {
  const out = Array.from({ length: Math.round((high - low) / step) }, () => 0)
  // 0.15 / 0.05 is a hair under 3 in floating point.
  for (const value of values) out[Math.min(out.length - 1, Math.max(0, Math.floor((value - low) / step + 1e-9)))]++
  return out
}

/**
 * A round count of schools under the tallest bar, for a line across the bars: 50 under 110.
 * Null when the tallest bar is too short for one.
 */
export function gridCount(most: number): number | null {
  const under = most * 0.75
  if (under < 1) return null
  const power = 10 ** Math.floor(Math.log10(under))
  return [5, 2, 1].map((times) => times * power).find((count) => count <= under) ?? null
}

/** What a bar holds, for its tip: "$70k to $75k: 110 schools", or "40% to 45%: 12 schools". */
export function barName(index: number, { low, step }: Bars, pay: boolean, count: number): string {
  const [from, to] = [low + index * step, low + (index + 1) * step]
  const say = (value: number): string => (pay ? `$${Math.round(value / 1000)}k` : `${Math.round(value * 100)}%`)
  return `${say(from)} to ${say(to)}: ${count.toLocaleString('en-US')} ${count === 1 ? 'school' : 'schools'}`
}

/** The value in the middle: half are under it. Null for none. */
export function middle(values: readonly number[]): number | null {
  if (values.length === 0) return null
  const sorted = values.toSorted((a, b) => a - b)
  const half = sorted.length >> 1
  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2
}

/**
 * Dots on one line, by where each is along it: the row each goes on, so that none covers
 * another. A dot goes on the first row with room, and on the last when none has. In the
 * order given.
 */
export function rowsOf(xs: readonly number[], rows: number, apart: number): number[] {
  const last = Array.from({ length: rows }, () => -Infinity)
  const out = xs.map(() => 0)
  for (const i of xs.map((_, at) => at).toSorted((a, b) => xs[a] - xs[b])) {
    const free = last.findIndex((x) => xs[i] - x >= apart)
    const row = free === -1 ? rows - 1 : free
    last[row] = xs[i]
    out[i] = row
  }
  return out
}
