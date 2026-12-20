// Rounding, color ranges and scales of pay figures.

/** Preserve the source's four decimal places when converting shares to percent. */
export const admissionPercent = (share: number): number => Math.round(share * 10_000) / 100

/** Pay is shown to the nearest $1,000. The figures carry noise and margins larger than that. */
export const thousands = (pay: number): number => Math.round(pay / 1000)
export const money = (pay: number): string => `$${thousands(pay)},000`
export const shortMoney = (pay: number): string => `$${thousands(pay)}k`

/** Show costs to the dollar, as used by the filters. When grants exceed costs the price is $0. */
export const dollars = (price: number): string => `$${Math.max(0, Math.round(price)).toLocaleString('en-US')}`

/** Compare the displayed medians at the same precision as the list. */
export function difference(pay: number, us: number) {
  const delta = thousands(pay) - thousands(us)
  return delta === 0 ? (pay === us ? 'Same' : 'Same to nearest $1,000') : `${delta > 0 ? '+' : '−'}${dollars(Math.abs(delta) * 1000)}`
}

/**
 * The color of a figure, by fixed pay ranges that are the same for every major and place, so a
 * color always means the same pay. Limits are in thousands, highest first.
 */
const LIMITS = [90, 70, 50] as const

/** The range a figure is in: 1 is the highest pay, 4 the lowest. The figure as shown decides. */
export function stepOf(pay: number): number {
  const at = LIMITS.findIndex((limit) => thousands(pay) >= limit)
  return at === -1 ? LIMITS.length + 1 : at + 1
}

/** What the key says for each range, highest first. */
export const RANGES: readonly { step: number; name: string }[] = [
  `$${LIMITS[0]}k or more`,
  ...LIMITS.slice(1).map((limit, i) => `$${limit}k to $${LIMITS[i]}k`),
  `Under $${LIMITS.at(-1)}k`,
].map((name, i) => ({ step: i + 1, name }))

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
