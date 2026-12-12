import { useEffect, useRef } from 'react'

import { COSTS, LABELS, type Limits } from '../lib/explore'
import { Icon } from './Icon'

export interface BudgetProps {
  limits: Limits
  onLimits: (next: Limits) => void
  status: string | null
}

export function Budget({ limits, onLimits, status }: BudgetProps) {
  return (
    <div className="budget">
      <p>Enter maximums in dollars. Schools missing a figure you limit are excluded.</p>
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
      <p>Net price is the annual average after grants for students with federal aid, in-state only at public schools. Debt covers the whole degree and is the median for graduates who borrowed.</p>
      {status && <p role="status">{status}</p>}
      <button type="button" className="btn btn--quiet" disabled={!Object.keys(limits).length} onClick={() => onLimits({})}>Clear cost limits</button>
    </div>
  )
}

export function BudgetDialog({ shown, onClose, ...props }: BudgetProps & { shown: number; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return (
    <dialog ref={ref} className="explore-dialog" aria-label="Cost limits" onClose={onClose} onClick={(event) => event.target === ref.current && onClose()}>
      <div>
        <header>
          <h2>Cost limits</h2>
          <button type="button" className="btn btn--icon" aria-label="Close" onClick={onClose}><Icon name="x" /></button>
        </header>
        <Budget {...props} />
        <button type="button" className="btn btn--primary btn--wide" onClick={onClose} aria-live="polite">
          {props.status ? 'Done' : shown === 1 ? 'Show 1 school' : `Show ${shown.toLocaleString('en-US')} schools`}
        </button>
      </div>
    </dialog>
  )
}
