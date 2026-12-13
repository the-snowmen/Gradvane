import { useEffect, useRef } from 'react'

import { COSTS, LABELS, RATES, type Limits } from '../lib/explore'
import { Icon } from './Icon'
import { IncomeSelect, type IncomeChoice } from './IncomeSelect'

export interface BudgetProps extends IncomeChoice {
  limits: Limits
  onLimits: (next: Limits) => void
  status: string | null
}

export function Budget({ limits, onLimits, status, income, onIncome }: BudgetProps) {
  return (
    <div className="budget">
      <IncomeSelect income={income} onIncome={onIncome} />
      <p>Net price is the annual average after grants for first-year, full-time students with federal aid. Public schools count in-state students only.</p>
      <p>Income stays in this tab until you reload. Shared links use all incomes.</p>
      <h3>Cost limits in dollars</h3>
      {COSTS.map((key) => (
        <label key={key}>
          {LABELS[key]}
          <input type="text" inputMode="numeric" placeholder="Any" value={limits[key] ?? ''} onChange={(event) => {
            const value = event.target.value.trim().replace(/^\$/, '').replaceAll(',', '')
            if (!/^\d{0,7}$/.test(value)) return
            const next = { ...limits }
            if (value) next[key] = Number(value)
            else delete next[key]
            onLimits(next)
          }} />
        </label>
      ))}
      <p>Debt is the median for borrowers over the whole degree. Schools missing a price you limit are excluded.</p>
      {status && <p role="status">{status}</p>}
      <button type="button" className="btn btn--quiet" disabled={!COSTS.some((key) => limits[key] !== undefined)} onClick={() => {
        const next = { ...limits }
        for (const key of COSTS) delete next[key]
        onLimits(next)
      }}>Clear cost limits</button>
    </div>
  )
}

export function SchoolFilters({ limits, onLimits }: Pick<BudgetProps, 'limits' | 'onLimits'>) {
  const conflict = limits.admit_min !== undefined && limits.admit_max !== undefined && limits.admit_min > limits.admit_max
  return (
    <div className="budget">
      <label>
        School type
        <select value={limits.sector ?? ''} onChange={(event) => {
          const next = { ...limits }
          const value = event.target.value
          if (value === 'public' || value === 'private') next.sector = value
          else delete next.sector
          onLimits(next)
        }}>
          <option value="">All schools</option>
          <option value="public">Public</option>
          <option value="private">Private</option>
        </select>
      </label>
      <h3>Rates in percent</h3>
      {RATES.map((key) => (
        <label key={key}>
          {LABELS[key]}
          <input type="text" className="budget__percent" inputMode="numeric" placeholder="Any" value={limits[key] ?? ''}
            aria-invalid={key !== 'grad_min' && conflict} onChange={(event) => {
              const value = event.target.value.trim().replace(/%$/, '')
              if (!/^\d{0,3}$/.test(value) || Number(value) > 100) return
              const next = { ...limits }
              if (value) next[key] = Number(value)
              else delete next[key]
              onLimits(next)
            }} />
        </label>
      ))}
      {conflict && <p role="alert">The minimum admission rate exceeds the maximum.</p>}
      <p>Graduation counts first-time, full-time students who finish within six years. Schools missing a rate you limit are excluded.</p>
      <button type="button" className="btn btn--quiet" disabled={!limits.sector && !RATES.some((key) => limits[key] !== undefined)} onClick={() => {
        const next = { ...limits }
        for (const key of RATES) delete next[key]
        delete next.sector
        onLimits(next)
      }}>Clear school type and rates</button>
    </div>
  )
}

export function BudgetDialog({ shown, onClose, ...props }: BudgetProps & { shown: number; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return (
    <dialog ref={ref} className="explore-dialog school-filters" aria-label="Filter schools" onClose={onClose} onClick={(event) => event.target === ref.current && onClose()}>
      <div>
        <header>
          <h2>Filter schools</h2>
          <button type="button" className="btn btn--icon" aria-label="Close" onClick={onClose}><Icon name="x" /></button>
        </header>
        <div className="school-filters__body">
          <Budget {...props} />
          <SchoolFilters {...props} />
        </div>
        <button type="button" className="btn btn--primary btn--wide" onClick={onClose} aria-live="polite">
          {props.status ? 'Done' : shown === 1 ? 'Show 1 school' : `Show ${shown.toLocaleString('en-US')} schools`}
        </button>
      </div>
    </dialog>
  )
}
