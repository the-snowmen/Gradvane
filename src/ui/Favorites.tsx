import { useCallback, useEffect, useRef, useState } from 'react'

import type { School } from '../data/types'
import { shortName } from '../lib/programs'
import { MAX_COMPARE } from '../lib/urlState'
import { Icon } from './Icon'

const KEY = 'gradvane.favorites'

export function favoriteIds(value: string | null): string[] {
  try {
    const ids: unknown = JSON.parse(value ?? '[]')
    return Array.isArray(ids) ? [...new Set(ids.filter((id) => typeof id === 'string' && /^\d{6,8}$/.test(id)))] : []
  } catch {
    return []
  }
}

function read() {
  try {
    return favoriteIds(localStorage.getItem(KEY))
  } catch {
    return []
  }
}

export function useFavorites() {
  const [ids, setIds] = useState(read)
  const [temporary, setTemporary] = useState(false)
  const current = useRef(ids)
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key !== KEY && event.key !== null) return
      current.current = read()
      setIds(current.current)
      setTemporary(false)
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  const toggle = useCallback((id: string) => {
    const before = current.current
    const next = before.includes(id) ? before.filter((one) => one !== id) : [...before, id]
    current.current = next
    setIds(next)
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
      setTemporary(false)
    } catch {
      setTemporary(true)
    }
  }, [])
  return { ids, temporary, toggle }
}

export function FavoriteButton({ saved, onToggle }: { saved: boolean; onToggle: () => void }) {
  const label = saved ? 'Remove from favorites' : 'Save to favorites'
  return (
    <button type="button" className="btn btn--small favorite" aria-pressed={saved} title={label} aria-label={label} onClick={onToggle}>
      <Icon name="heart" />
    </button>
  )
}

export function Favorites({ schools, compared, onCompare, temporary, onPage, onRemove, onClose }: {
  schools: School[]
  compared: School[]
  onCompare: (ids: string[]) => void
  temporary: boolean
  onPage: (id: string) => void
  onRemove: (id: string) => void
  onClose: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  // Keep the draft out of shared links until the reader presses Compare.
  const [draft, setDraft] = useState(() => (compared.length || schools.length > MAX_COMPARE ? compared : schools).map(({ id }) => id))
  const other = compared.filter(({ id }) => !schools.some((school) => school.id === id))
  const options = [...schools, ...other]
  const chosen = draft.filter((id) => options.some((school) => school.id === id))
  const full = chosen.length >= MAX_COMPARE
  return (
    <dialog className="explore-dialog favorites" aria-label="Favorites" ref={ref} onCancel={onClose} onClick={(event) => event.target === ref.current && onClose()}>
      <div>
        <header>
          <h2>Favorites ({schools.length})</h2>
          <button type="button" className="btn btn--icon" aria-label="Close" onClick={onClose}><Icon name="x" /></button>
        </header>
        <p>{temporary ? 'Storage unavailable. Favorites will be lost when you reload.' : 'Favorites stay in this browser. Schools you compare appear in shared links.'}</p>
        {schools.length === 0 && <p>Select a school and press the heart to save it here.</p>}
        <div className="favorites__list">
          {options.map((school, index) => (
            <div key={school.id} className="saved-school">
              <label>
                <input type="checkbox" aria-label={`Compare ${shortName(school.name)}`} checked={chosen.includes(school.id)}
                  disabled={full && !chosen.includes(school.id)}
                  onChange={(event) => setDraft(event.target.checked ? [...chosen, school.id] : chosen.filter((id) => id !== school.id))} />
              </label>
              <button type="button" onClick={() => onPage(school.id)}>
                <b>{shortName(school.name)}</b>
                <span>{school.city}, {school.state}{index >= schools.length && ' · Already in comparison'}</span>
              </button>
              {index < schools.length && (
                <button type="button" className="btn btn--icon" aria-label={`Remove ${school.name} from favorites`} title="Remove from favorites" onClick={() => onRemove(school.id)}>
                  <Icon name="x" />
                </button>
              )}
            </div>
          ))}
        </div>
        {options.length > 0 && (
          <footer>
            <p role="status">{full ? 'Uncheck a school to choose another.' : `Choose 2 to ${MAX_COMPARE} schools.`}</p>
            <button type="button" className="btn btn--primary" disabled={chosen.length < 2} onClick={() => onCompare(chosen)}>
              Compare ({chosen.length})
            </button>
          </footer>
        )}
      </div>
    </dialog>
  )
}
