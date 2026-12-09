const KEY = 'gradvane.map-tip'

/** Whether the tip was hidden or acted on before, in this browser. */
export function tipSeen(): boolean {
  try {
    return window.localStorage.getItem(KEY) === 'seen'
  } catch {
    // A browser that lets nothing be kept shows the tip on every visit.
    return false
  }
}

export function markTipSeen(): void {
  try {
    window.localStorage.setItem(KEY, 'seen')
  } catch {
    // Nothing to do: the tip comes back on the next visit.
  }
}

/** Says that a spot on the map can be chosen to search near. It goes away once that was done, or on its button. */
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
