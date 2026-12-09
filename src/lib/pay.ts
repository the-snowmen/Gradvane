// Rounding, color steps and scales of pay figures.

/** Pay is shown to the nearest $1,000. The figures carry noise and margins larger than that. */
export const thousands = (pay: number): number => Math.round(pay / 1000)
export const money = (pay: number): string => `$${thousands(pay)},000`
export const shortMoney = (pay: number): string => `$${thousands(pay)}k`

/** The value below which a share of the sorted figures lie. */
function quantile(sorted: readonly number[], share: number): number {
  const at = (sorted.length - 1) * share
  const low = Math.floor(at)
  return sorted[low] + (sorted[Math.min(low + 1, sorted.length - 1)] - sorted[low]) * (at - low)
}

/** The lower limits, in thousands, of the four highest of five color steps. Highest first. */
export type Steps = readonly [number, number, number, number]

/**
 * The color steps of a major, from the pay of every US college that teaches it. The
 * middle step holds the median college. A step is $5,000, or $10,000 when the middle
 * three fifths of the colleges are more than $25,000 apart. The steps do not change
 * with the place, so a color means the same everywhere.
 */
export function colorSteps(pays: readonly number[]): Steps {
  const sorted = pays.map((pay) => pay / 1000).toSorted((a, b) => a - b)
  if (sorted.length === 0) return [20, 15, 10, 5]
  const size = quantile(sorted, 0.8) - quantile(sorted, 0.2) > 25 ? 10 : 5
  const middle = Math.max(Math.floor(Math.round(quantile(sorted, 0.5)) / size) * size, size * 2)
  return [middle + 2 * size, middle + size, middle, middle - size]
}

/** The color step of a figure: 1 is the highest pay, 5 the lowest. The figure as shown decides. */
export function stepOf(pay: number, steps: Steps): number {
  const at = steps.findIndex((limit) => thousands(pay) >= limit)
  return at === -1 ? 5 : at + 1
}

/** What the color key says for each step, highest first. */
export const stepNames = (steps: Steps): string[] => [
  `$${steps[0]}k+`,
  ...steps.slice(1).map((limit, i) => `$${limit}–${steps[i]}k`),
  `Under $${steps[3]}k`,
]

/** A scale in thousands of dollars, with the values to write on it. */
export interface Scale {
  low: number
  high: number
  ticks: number[]
}

const upTo = (from: number, to: number, by: number): number[] => Array.from({ length: Math.floor((to - from) / by + 1e-9) + 1 }, (_, i) => from + i * by)

/** The scale of the list's chart: it holds every figure, with three or so round values. */
export function listScale(pays: readonly number[]): Scale {
  const low = Math.floor((Math.min(...pays) / 1000 - 1) / 5) * 5
  const high = Math.max(Math.ceil((Math.max(...pays) / 1000 + 1) / 5) * 5, low + 15)
  const by = [5, 10, 15, 20, 25, 50, 100].find((size) => (high - low) / size <= 3.4) ?? 100
  const from = Math.ceil((low + 2) / 5) * 5
  return { low, high, ticks: upTo(from, high - 2, by).slice(0, 4) }
}

/** The upright scale of the admission chart. */
export function chartScale(pays: readonly number[]): Scale {
  const min = Math.min(...pays) / 1000
  const max = Math.max(...pays) / 1000
  const by = [5, 10, 20, 25, 50].find((size) => (max - min) / size <= 6) ?? 50
  const low = Math.floor(min / by) * by
  return { low, high: max + (max - low) * 0.04, ticks: upTo(low, max, by) }
}
