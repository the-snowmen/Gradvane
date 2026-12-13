import { useEffect, useId, useRef, type ReactNode } from 'react'

import { COSTS, LABELS, RATES, type Limits } from '../lib/explore'
import { Icon } from './Icon'
import { IncomeSelect, type IncomeChoice } from './IncomeSelect'

export interface BudgetProps extends IncomeChoice {
  limits: Limits
  onLimits: (next: Limits) => void
  status: string | null
}

const groups = { cost: 'Income & costs', school: 'School type & rates' }

function FilterGroup({ kind, sheet, count, children }: {
  kind: keyof typeof groups
  sheet: boolean
  count: number
  children: ReactNode
}) {
  const id = useId()
  const className = `filter-group filters__${kind}`
  const title = groups[kind]
  if (sheet) return (
    <details className={className} onToggle={(event) => {
      if (event.currentTarget.open) event.currentTarget.scrollIntoView({ block: 'start' })
    }}>
      <summary>{title}{count ? ` (${count})` : ''}</summary>
      {children}
    </details>
  )
  return (
    <section className={className} aria-labelledby={id}>
      <h3 id={id}>{title}</h3>
      {children}
    </section>
  )
}

export function FilterGroups({ budget, sheet = false }: { budget: BudgetProps; sheet?: boolean }) {
  const costCount = COSTS.filter((key) => budget.limits[key] !== undefined).length
  const schoolCount = Object.keys(budget.limits).length - costCount
  return (
    <>
      <FilterGroup kind="cost" sheet={sheet} count={costCount + Number(budget.income !== null)}>
        <Budget {...budget} sheet={sheet} />
      </FilterGroup>
      <FilterGroup kind="school" sheet={sheet} count={schoolCount}>
        <SchoolFilters limits={budget.limits} onLimits={budget.onLimits} sheet={sheet} />
      </FilterGroup>
    </>
  )
}

function Budget({ limits, onLimits, status, income, onIncome, sheet }: BudgetProps & { sheet: boolean }) {
  const Heading = sheet ? 'h3' : 'h4'
  const priceNote = useId()
  const privacyNote = useId()
  const incomeNotes = (
    <>
      <p id={priceNote}>Net price is the annual average after grants for first-year, full-time students with federal aid. Public schools count in-state students only.</p>
      <p id={privacyNote}>Income stays in this tab until you reload. Shared links use all incomes.</p>
    </>
  )
  return (
    <div className="budget">
      <IncomeSelect income={income} onIncome={onIncome} describedBy={`${priceNote} ${privacyNote}`} />
      {sheet && incomeNotes}
      <Heading>Cost limits in dollars</Heading>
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
      {!sheet && incomeNotes}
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

function SchoolFilters({ limits, onLimits, sheet }: Pick<BudgetProps, 'limits' | 'onLimits'> & { sheet: boolean }) {
  const Heading = sheet ? 'h3' : 'h4'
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
      <Heading>Rates in percent</Heading>
      {RATES.map((key) => (
        <label key={key}>
          {LABELS[key]}
          <input type="text" inputMode="numeric" placeholder="Any" value={limits[key] ?? ''}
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
  // Restore focus and update React together so Filters can reopen immediately.
  const close = () => {
    ref.current?.close()
    onClose()
  }
  return (
    <dialog ref={ref} className="explore-dialog school-filters" aria-label="Filter schools" onCancel={close} onClick={(event) => event.target === ref.current && close()}>
      <div>
        <header>
          <h2>Filter schools</h2>
          <button type="button" className="btn btn--icon" aria-label="Close" onClick={close}><Icon name="x" /></button>
        </header>
        <div className="school-filters__body">
          <FilterGroups budget={props} />
        </div>
        <button type="button" className="btn btn--primary btn--wide" onClick={close} aria-live="polite">
          {props.status ? 'Done' : shown === 1 ? 'Show 1 school' : `Show ${shown.toLocaleString('en-US')} schools`}
        </button>
      </div>
    </dialog>
  )
}
