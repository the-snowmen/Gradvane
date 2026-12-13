// On a phone the list controls share one sheet.

import { useEffect, useId, useRef } from 'react'

import { LAST, LAST_CHOICES, LAST_FOR_ALL, isLast, orderKey, orderName, type Last, type Order } from '../lib/order'
import { Budget, SchoolFilters, type BudgetProps } from './Budget'
import { mapLabel, type MapChoice } from './Key'
import { COSTS, METRICS, readMetric } from '../lib/explore'
import { RANGES } from '../lib/pay'

export function FilterSheet({ plot, budget, choice, open, onClose, last, band, onBand, all, onLast, orders, order, onOrder, hideName, hide, onHide, shown }: {
  plot: boolean
  budget: BudgetProps
  choice: MapChoice
  band: number | null
  onBand: (band: number | null) => void
  last: Last
  all: boolean
  onLast: (next: Last) => void
  open: boolean
  onClose: () => void
  /** The orders this list offers. */
  orders: readonly Order[]
  order: Order
  onOrder: (order: Order) => void
  /** "Hide schools without pay", or the same for all majors. */
  hideName: string
  hide: boolean
  onHide: (hide: boolean) => void
  /** How many schools the list shows as it is set. */
  shown: number
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const name = useId()
  const costCount = COSTS.filter((key) => budget.limits[key] !== undefined).length
  const schoolCount = Object.keys(budget.limits).length - costCount
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      className="filters"
      ref={ref}
      aria-labelledby={name}
      onClose={onClose}
      // A press on the shade around the sheet closes it.
      onClick={(event) => event.target === ref.current && onClose()}
    >
      <div className="filters__body">
        <h2 id={name}>{plot ? 'Filter schools' : 'Sort and filter'}</h2>
        {!plot && <label className="filters__metric">
          Show for each school
          <select value={last} onChange={(event) => {
            if (isLast(event.target.value)) onLast(event.target.value)
          }}>
            {(all ? LAST_FOR_ALL : LAST).map((choice) => <option key={choice} value={choice}>{LAST_CHOICES[choice]}</option>)}
          </select>
        </label>}
        {!all && (
          <label className="filters__metric">
            Median pay after 4 years
            <select value={band ?? ''} onChange={(event) => onBand(Number(event.target.value) || null)}>
              <option value="">All pay ranges</option>
              {RANGES.toReversed().map(({ step, name }) => <option key={step} value={step}>{name}</option>)}
            </select>
          </label>
        )}
        <label className="filters__metric">
          Color map by
          <select value={choice.metric} onChange={(event) => choice.onMetric(readMetric(event.target.value))}>
            {METRICS.map((key) => <option key={key} value={key}>{key === 'pay' && !all ? 'Median pay, 4 years out' : mapLabel(key, all)}</option>)}
          </select>
        </label>
        <details className="filters__cost" onToggle={(event) => {
          if (event.currentTarget.open) event.currentTarget.scrollIntoView({ block: 'start' })
        }}>
          <summary>Cost limits and income{costCount ? ` (${costCount})` : ''}</summary>
          <Budget {...budget} />
        </details>
        <details className="filters__school" onToggle={(event) => {
          if (event.currentTarget.open) event.currentTarget.scrollIntoView({ block: 'start' })
        }}>
          <summary>School type and rates{schoolCount ? ` (${schoolCount})` : ''}</summary>
          <SchoolFilters {...budget} />
        </details>
        {!plot && <fieldset>
          <legend>Sort by</legend>
          {orders.map((choice) => (
            <label key={orderKey(choice)} className="filters__opt">
              <span>{orderName(choice)}</span>
              <input type="radio" name="order" checked={orderKey(choice) === orderKey(order)} onChange={() => onOrder(choice)} />
            </label>
          ))}
        </fieldset>}
        <label className="filters__opt filters__switch">
          <span>{hideName}</span>
          <input type="checkbox" role="switch" checked={hide} onChange={(event) => onHide(event.target.checked)} />
        </label>
      </div>
      <div className="filters__footer">
        <button type="button" className="btn btn--primary btn--wide" onClick={onClose} aria-live="polite">
          {budget.status ? 'Done' : shown === 1 ? 'Show 1 school' : `Show ${shown.toLocaleString('en-US')} schools`}
        </button>
      </div>
    </dialog>
  )
}
