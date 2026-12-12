import { useCallback, useEffect, useRef, useState } from 'react'

import type { School } from '../data/types'
import { shortName } from '../lib/programs'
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

export function Favorites({ schools, temporary, onPage, onRemove, onClose }: {
  schools: School[]
  temporary: boolean
  onPage: (id: string) => void
  onRemove: (id: string) => void
  onClose: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return (
    <dialog className="explore-dialog" aria-label="Favorites" ref={ref} onClose={onClose} onClick={(event) => event.target === ref.current && onClose()}>
      <div>
        <header>
          <h2>Favorites ({schools.length})</h2>
          <button type="button" className="btn btn--icon" aria-label="Close" onClick={onClose}><Icon name="x" /></button>
        </header>
        <p>{temporary ? 'Storage unavailable. Favorites will be lost when you reload.' : 'Saved in this browser only. Shared links leave out your favorites.'}</p>
        {schools.length === 0 && <p>Select a school and press the heart to save it here.</p>}
        {schools.map((school) => (
          <div key={school.id} className="saved-school">
            <button type="button" onClick={() => onPage(school.id)}>
              <b>{shortName(school.name)}</b>
              <span>{school.city}, {school.state}</span>
            </button>
            <button type="button" className="btn btn--icon" aria-label={`Remove ${school.name} from favorites`} title="Remove from favorites" onClick={() => onRemove(school.id)}>
              <Icon name="x" />
            </button>
          </div>
        ))}
      </div>
    </dialog>
  )
}
