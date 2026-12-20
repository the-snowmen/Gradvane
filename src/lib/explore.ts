import type { ListCost, Program } from '../data/types'
import { admissionPercent, dollars, stepOf } from './pay'

export const COSTS = ['net', 'tuition_in', 'tuition_out', 'debt_all'] as const satisfies readonly (keyof ListCost)[]
export type Cost = typeof COSTS[number]
export const RATES = ['admit_min', 'admit_max', 'grad_min'] as const
export type Rate = typeof RATES[number]
export const CONDITIONS = [...COSTS, 'sector', ...RATES] as const
export type Condition = typeof CONDITIONS[number]
export type Limits = Partial<Record<Cost | Rate, number>> & { sector?: 'public' | 'private' }
export const METRICS = ['pay', ...COSTS, 'admits'] as const
export type Metric = typeof METRICS[number]
export const LABELS = {
  net: 'Annual net price',
  tuition_in: 'Annual in-state tuition',
  tuition_out: 'Annual out-of-state tuition',
  debt_all: 'Federal debt, all majors',
  admits: 'Admission rate',
  sector: 'School type',
  admit_min: 'Minimum admission rate',
  admit_max: 'Maximum admission rate',
  grad_min: 'Minimum graduation rate',
}

/** The income selection lives only in React state. Preserve nulls and zeroes, and leave the shared source map intact. */
export function costsForIncome(costs: ReadonlyMap<string, ListCost> | null, income: number | null) {
  if (income === null || !costs) return costs
  const selected = new Map<string, ListCost>()
  for (const [id, row] of costs) selected.set(id, { ...row, net: row.bands?.[income] ?? null })
  return selected
}

export function readMetric(value: string | null): Metric {
  return METRICS.find((key) => key === value) ?? 'pay'
}

export function readLimits(params: URLSearchParams): Limits {
  const limits: Limits = {}
  for (const key of COSTS) {
    const value = params.get(key)
    if (value && /^\d{1,7}$/.test(value)) limits[key] = Number(value)
  }
  const sector = params.get('sector')
  if (sector === 'public' || sector === 'private') limits.sector = sector
  for (const key of RATES) {
    const value = params.get(key)
    if (value && /^\d{1,3}$/.test(value) && Number(value) <= 100) limits[key] = Number(value)
  }
  return limits
}

export function rateOf(program: Program, key: Rate): number | null {
  const raw = key === 'grad_min' ? program.finish : program.admits
  return raw == null ? null : key === 'grad_min' ? Math.round(100 * raw) : admissionPercent(raw)
}

export function meetsLimit(program: Program, key: Condition, limits: Limits): boolean {
  if (limits[key] === undefined) return true
  if (key === 'sector') return program.public === (limits.sector === 'public')
  if (key === 'admit_min' || key === 'admit_max' || key === 'grad_min') {
    const rate = rateOf(program, key)
    return rate !== null && (key === 'admit_max' ? rate <= limits[key]! : rate >= limits[key]!)
  }
  const cost = program[key]
  return cost != null && cost <= limits[key]!
}

export const withinBudget = (program: Program, limits: Limits): boolean => COSTS.every((key) => meetsLimit(program, key, limits))
export const meetsLimits = (program: Program, limits: Limits): boolean => CONDITIONS.every((key) => meetsLimit(program, key, limits))

// Compare displayed values to fixed thresholds, so the colors mean the same thing in every search.
const price = [10000, 20000, 30000]
const thresholds = { net: price, tuition_in: price, tuition_out: price, debt_all: [15000, 20000, 25000], admits: [25, 50, 75] }

export function ranges(metric: Exclude<Metric, 'pay'>) {
  const [low, mid, high] = thresholds[metric].map((v) => metric === 'admits' ? v + '%' : '$' + v / 1000 + 'k')
  return [`Under ${low}`, `${low} to ${mid}`, `${mid} to ${high}`, `${high} or more`]
}

export function metricText(program: Program, metric: Exclude<Metric, 'pay'>) {
  const value = program[metric]
  if (value == null) return 'No figure'
  if (metric === 'admits') return admissionPercent(value) + '%'
  return dollars(value)
}

export function mapStep(program: Program, all: boolean, metric: Metric) {
  if (metric === 'pay') {
    if (all) return program.compared > 0 ? 'plain' : null
    return program.year4 === null ? null : stepOf(program.year4)
  }
  const raw = program[metric]
  if (raw == null) return null
  const value = metric === 'admits' ? admissionPercent(raw) : raw
  return 4 - thresholds[metric].filter((limit) => value >= limit).length
}
