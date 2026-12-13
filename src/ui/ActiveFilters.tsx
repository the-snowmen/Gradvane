import { useId, useState } from 'react'

import { Icon } from './Icon'

export interface ActiveFilter {
  key: string
  label: string
  action: string
  clear: () => void
}

interface Props {
  filters: ActiveFilter[]
  shown: number | string
  total: number
  reporting: number
  scope: string | null
  all: boolean
  onClear: () => void
  onRemove: () => void
  onRaise?: () => void
}

/** The count stays visible even when the phone sheet only has room for the map key. */
export function ActiveFilters({ filters, shown, total, reporting, scope, all, onClear, onRemove, onRaise }: Props) {
  const [collapsed, setCollapsed] = useState(false)
  const id = useId()
  const expanded = !onRaise && !collapsed
  const count = filters.length
  return (
    <div className="active-filters" role="group" aria-label="Active filters">
      <button type="button" className="active-filters__toggle" aria-expanded={expanded} aria-controls={id} onClick={() => {
        setCollapsed(expanded)
        onRaise?.()
      }}>
        <Icon name="filter" size={14} />
        {count} {count === 1 ? 'filter' : 'filters'}
        <Icon name={expanded || onRaise ? 'up' : 'down'} size={12} />
      </button>
      <span className="active-filters__count" role="status">
        {typeof shown === 'string' ? shown : <>
          <strong>{shown.toLocaleString('en-US')}</strong> of {total.toLocaleString('en-US')} {total === 1 ? 'school' : 'schools'}
        </>}
        {scope && !onRaise && <small>{scope} · {reporting.toLocaleString('en-US')} {all ? 'with comparisons' : 'with pay'}</small>}
      </span>
      <div className="active-filters__chips" id={id} hidden={!expanded}>
        {filters.map(({ key, label, action, clear }) => (
          <button type="button" key={key} aria-label={action} aria-description={label} title={action} onClick={() => {
            onRemove()
            clear()
          }}>
            {label}<Icon name="x" size={13} />
          </button>
        ))}
      </div>
      <button type="button" className="active-filters__clear" aria-label="Clear all filters" onClick={onClear}>Clear all</button>
    </div>
  )
}
