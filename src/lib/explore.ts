import type { ListCost, Program } from '../data/types'
import { dollars, hundreds, stepOf } from './pay'
import { hasFigure } from './programs'

export const COSTS = ['net', 'tuition_in', 'tuition_out', 'debt_all'] as const satisfies readonly (keyof ListCost)[]
export type Cost = typeof COSTS[number]
export type Limits = Partial<Record<Cost, number>>
export const METRICS = ['pay', ...COSTS, 'admits'] as const
export type Metric = typeof METRICS[number]
export const LABELS = {
  net: 'Annual net price',
  tuition_in: 'Annual in-state tuition',
  tuition_out: 'Annual out-of-state tuition',
  debt_all: 'Federal debt, all majors',
  admits: 'Admission rate',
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
  return limits
}

export function withinBudget(program: Program, limits: Limits): boolean {
  return COSTS.every((key) => {
    const max = limits[key]
    const value = program[key]
    return max === undefined || (value != null && value <= max)
  })
}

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
  if (metric === 'admits') return Math.round(value * 100) + '%'
  return metric.startsWith('tuition') ? dollars(value) : hundreds(value)
}

export function mapStep(program: Program, all: boolean, metric: Metric) {
  if (metric === 'pay') return !hasFigure(program, all) ? null : all ? 'plain' : stepOf(program.year4!)
  const raw = program[metric]
  if (raw == null) return null
  const value = metric === 'admits' ? Math.round(raw * 100) : metric.startsWith('tuition') ? raw : Math.round(raw / 100) * 100
  return 4 - thresholds[metric].filter((limit) => value >= limit).length
}
