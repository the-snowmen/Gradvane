// Phone bottom sheet with three resting heights (peek / half / full), dragged
// by its handle and snapped on release. The sheet's vertical offset rides on the
// CSS variable `--sheet-ty`; desktop CSS ignores it, so the hook is inert there.
// Carried over from the author's portfolio site.

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'

export type Detent = 'peek' | 'half' | 'full'
const ORDER: Detent[] = ['peek', 'half', 'full']
export const PEEK_PX = 150 // strip left showing in the peek state: the counts and the key
export const SHEET_VH = 0.88 // sheet height as a fraction of the viewport
const HALF = 0.32 // how far down the sheet's top edge sits at half, which leaves the map 44% of the screen
const FLICK = 6 // px in the last move that counts as a flick

function detentY(detent: Detent, h: number): number {
  if (detent === 'full') return 0
  if (detent === 'half') return Math.max(0, Math.round(h * HALF))
  return Math.max(0, Math.round(h * SHEET_VH) - PEEK_PX)
}

/** Pixels of the sheet showing above the bottom edge at a detent. */
export function sheetVisible(detent: Detent, h: number): number {
  return Math.round(h * SHEET_VH) - detentY(detent, h)
}

/**
 * The room the map's credits keep clear above the bottom edge: the part of the
 * sheet that shows, up to its middle height. Raised past that, the sheet slides
 * over them.
 */
export function creditsInset(ty: number, h: number): number {
  return Math.min(Math.round(h * SHEET_VH) - ty, sheetVisible('half', h))
}

export interface SheetControls {
  detent: Detent
  /** True while a finger holds the sheet. */
  dragging: boolean
  /** See `creditsInset`, for the sheet where it is now. */
  creditsInset: number
  setDetent: (d: Detent) => void
  style: CSSProperties
  onGrabPointerDown: (e: ReactPointerEvent) => void
  onGrabClick: () => void
  onGrabKeyDown: (e: ReactKeyboardEvent) => void
}

export function useSheetDrag(enabled: boolean): SheetControls {
  const [detent, setDetent] = useState<Detent>('half')
  const [ty, setTy] = useState<number>(() => detentY('half', window.innerHeight))
  const [dragging, setDragging] = useState(false)
  const dragged = useRef(false)

  useEffect(() => {
    const sync = () => setTy(detentY(detent, window.innerHeight))
    sync()
    window.addEventListener('resize', sync)
    return () => window.removeEventListener('resize', sync)
  }, [detent])

  const onGrabPointerDown = (e: ReactPointerEvent) => {
    if (!enabled) return
    e.preventDefault()
    const startPointerY = e.clientY
    const startTy = ty
    const maxTy = detentY('peek', window.innerHeight)
    let curTy = startTy
    let prevY = startPointerY
    let lastDy = 0
    dragged.current = false
    setDragging(true)

    const onMove = (ev: PointerEvent) => {
      lastDy = ev.clientY - prevY
      prevY = ev.clientY
      if (Math.abs(ev.clientY - startPointerY) > 4) dragged.current = true
      curTy = Math.min(maxTy, Math.max(0, startTy + (ev.clientY - startPointerY)))
      setTy(curTy)
    }
    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      setDragging(false)
      if (ev.type === 'pointercancel') {
        setTy(startTy)
        return
      }
      if (!dragged.current) {
        setTy(startTy)
        return
      }
      const h = window.innerHeight
      const targets = ORDER.map((d) => ({ d, y: detentY(d, h) }))
      let nearest = targets.reduce((a, b) => (Math.abs(b.y - curTy) < Math.abs(a.y - curTy) ? b : a))
      const idx = ORDER.indexOf(nearest.d)
      if (lastDy < -FLICK) nearest = targets[Math.min(ORDER.length - 1, idx + 1)]
      else if (lastDy > FLICK) nearest = targets[Math.max(0, idx - 1)]
      setDetent(nearest.d)
      setTy(nearest.y)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }

  const onGrabClick = () => {
    if (!dragged.current) setDetent((d) => (d === 'full' ? 'peek' : 'full'))
    dragged.current = false
  }

  const onGrabKeyDown = (e: ReactKeyboardEvent) => {
    if (!enabled) return
    const idx = ORDER.indexOf(detent)
    dragged.current = false
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      setDetent(ORDER[Math.min(ORDER.length - 1, idx + 1)])
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setDetent(ORDER[Math.max(0, idx - 1)])
    }
  }

  const style = useMemo<CSSProperties>(
    () => ({ '--sheet-ty': `${ty}px`, transition: dragging ? 'none' : undefined }) as CSSProperties,
    [ty, dragging],
  )

  return {
    detent,
    setDetent,
    dragging,
    creditsInset: creditsInset(ty, window.innerHeight),
    style,
    onGrabPointerDown,
    onGrabClick,
    onGrabKeyDown,
  }
}
