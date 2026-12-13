import { useEffect, useRef } from 'react'

import { explain, suggestions, type Filters } from '../lib/filters'
import { shortName, type Near } from '../lib/programs'
import type { AppState } from '../lib/urlState'
import { Icon } from './Icon'

interface Props {
  filters: Filters
  focusName: string | null
  onApply: (changes: Partial<AppState>) => void
}

export function OutsideList({ school, filters, focusName, costStatus, onApply, onPage, onClose }: Props & {
  school: Near
  costStatus: string | null
  onPage: () => void
  onClose: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  const { reasons, changes } = explain(school, filters, focusName)
  return (
    <dialog ref={ref} className="explore-dialog outside" aria-labelledby="outside-school" onCancel={onClose}
      onClick={(event) => event.target === ref.current && onClose()}>
      <div>
        <header>
          <h2 id="outside-school">{shortName(school.name)}</h2>
          <button type="button" className="btn btn--icon" aria-label="Close" onClick={onClose}><Icon name="x" /></button>
        </header>
        <p>{school.city}, {school.state}</p>
        {costStatus ? <p role="status">{costStatus}</p> : reasons.length > 0 && <>
          <h3>Why isn’t this school listed?</h3>
          <ul>
            {reasons.map(({ key, why, action }) => (
              <li key={key}>
                <span>{why}</span>
                <small>{action} to include it</small>
              </li>
            ))}
          </ul>
        </>}
        <button type="button" className="btn btn--primary" disabled={!!costStatus} onClick={() => onApply(changes)}>
          {reasons.length ? 'Apply changes and show school' : 'Show in list'}
        </button>
        <button type="button" className="btn" onClick={onPage}>View school without changing filters</button>
        <button type="button" className="btn btn--quiet" onClick={onClose}>Cancel</button>
      </div>
    </dialog>
  )
}

export function EmptyResults({ schools, filters, focusName, onApply }: Props & { schools: readonly Near[] }) {
  const choices = suggestions(schools, filters, focusName)
  return (
    <div className="card empty-results">
      <h3 role="status">{choices.length ? 'No schools match these filters.' : 'No schools have data for this major.'}</h3>
      {choices.map(({ actions, count, changes, school }) => (
        <button className="btn" type="button" key={actions.join()} onClick={() => onApply(changes)}>
          <span>{actions.join(' · ')} {school ? <>to include <b>{school}</b>{count > 1 && ` and ${count - 1} more`}</> :
            <>to see <b>{count.toLocaleString('en-US')} {count === 1 ? 'school' : 'schools'}</b></>}</span>
          <Icon name="right" size={14} />
        </button>
      ))}
      {!choices.length && <p>Try a different major or choose All majors.</p>}
    </div>
  )
}
