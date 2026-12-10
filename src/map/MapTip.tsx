import { useEffect, useRef } from 'react'

import { Icon } from '../ui/Icon'

const KEY = 'gradvane.map-tip'

/**
 * Whether the tip shows, from what the browser keeps: never again once a spot was picked on
 * the map, and not for the rest of a visit in which it was closed. Closing it alone does not
 * hide it for good, so it reminds those who closed it without trying it. "seen", which closing
 * it kept before, counts as not picked.
 */
export const tipShows = (kept: string | null, visit: string | null): boolean => kept !== 'used' && visit !== 'closed'

function read(store: () => Storage): string | null {
  try {
    return store().getItem(KEY)
  } catch {
    // A browser that lets nothing be kept shows the tip on every visit.
    return null
  }
}

function keep(store: () => Storage, value: string): void {
  try {
    store().setItem(KEY, value)
  } catch {
    // Nothing to do: the tip comes back on the next visit.
  }
}

export const tipWanted = (): boolean => tipShows(read(() => window.localStorage), read(() => window.sessionStorage))

/** A spot was picked on the map, in any way: the tip has done its job in this browser. */
export const markSpotPicked = (): void => keep(() => window.localStorage, 'used')

/** The tip was closed: hidden for this visit, back on the next one. */
export const markTipClosed = (): void => keep(() => window.sessionStorage, 'closed')

/** Says that a spot on the map can be chosen to search near. */
export function MapTip({ touch, onHide }: { /** A screen without a mouse: a press and hold does what a right-click does. */ touch: boolean; onHide: () => void }) {
  return (
    <div className="maphint" role="note">
      <span>{touch ? 'Press and hold the map to search near that spot.' : 'Right-click the map to search near that spot.'}</span>
      <button type="button" aria-label="Hide this tip" onClick={onHide}>
        ×
      </button>
    </div>
  )
}

/**
 * Shown while a spot is being picked, in place of the tip: what to do, and a way out. A press
 * of the map then opens the menu a right-click opens, so a stray press never moves the search.
 */
export function PickBar({ touch, onCancel }: { touch: boolean; onCancel: () => void }) {
  const cancelRef = useRef<HTMLButtonElement>(null)
  // Taken first, so a keyboard, which cannot pick a spot, has its way out at once.
  useEffect(() => cancelRef.current?.focus({ preventScroll: true }), [])
  return (
    <div className="pickbar" role="status">
      <span>
        <Icon name="spot" />
        {touch ? 'Tap the map to search near that spot.' : 'Click the map to search near that spot.'}
      </span>
      <button type="button" className="btn btn--small" ref={cancelRef} onClick={onCancel}>
        Cancel
      </button>
    </div>
  )
}
