import type { Map as MapLibreMap, MapMouseEvent } from 'maplibre-gl'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

import { loadTowns } from '../data/load'
import type { Place, Town } from '../data/types'
import type { Point } from '../lib/geo'
import { placeAt } from '../lib/placeSearch'
import type { Inset } from './MapView'

/** How long a finger holds still before the menu opens, and how far it may drift, in pixels. */
const HOLD = 500
const DRIFT = 10

interface Props {
  map: MapLibreMap
  inset: Inset
  onStart: (place: Place) => void
  /** The menu was opened, by a right-click or a press and hold. */
  onOpen?: () => void
}

/** The menu of a right-click on the map, or of a press and hold: start from that spot. */
export function StartMenu({ map, inset, onStart, onOpen }: Props) {
  const [spot, setSpot] = useState<Point | null>(null)
  const [towns, setTowns] = useState<Town[] | null>(null)
  const [failed, setFailed] = useState(false)
  const markRef = useRef<HTMLElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  // Read through a ref, so the map's listeners are set once.
  const onOpenRef = useRef(onOpen)
  onOpenRef.current = onOpen

  useEffect(() => {
    const open = ({ lng, lat }: { lng: number; lat: number }) => {
      setSpot({ lat, lon: lng })
      onOpenRef.current?.()
    }
    const onMenu = (event: MapMouseEvent) => {
      event.originalEvent.preventDefault()
      open(event.lngLat.wrap())
    }
    map.on('contextmenu', onMenu)

    // An iPhone has no right-click event for a press and hold, so it is timed here.
    const box = map.getCanvasContainer()
    let timer = 0
    let from: [number, number] = [0, 0]
    let held = false
    const stop = () => window.clearTimeout(timer)
    const onStartTouch = (event: TouchEvent) => {
      stop()
      held = false
      if (event.touches.length !== 1) return
      const { clientX, clientY } = event.touches[0]
      from = [clientX, clientY]
      timer = window.setTimeout(() => {
        held = true
        const { left, top } = box.getBoundingClientRect()
        open(map.unproject([clientX - left, clientY - top]).wrap())
      }, HOLD)
    }
    const onMoveTouch = (event: TouchEvent) => {
      const { clientX, clientY } = event.touches[0]
      if (Math.hypot(clientX - from[0], clientY - from[1]) > DRIFT) stop()
    }
    // Letting go after a hold is not a press of the dot under the finger.
    const onClick = (event: MouseEvent) => {
      if (held) event.stopPropagation()
      held = false
    }
    box.addEventListener('touchstart', onStartTouch, { passive: true })
    box.addEventListener('touchmove', onMoveTouch, { passive: true })
    box.addEventListener('touchend', stop)
    box.addEventListener('touchcancel', stop)
    box.addEventListener('click', onClick, { capture: true })
    return () => {
      stop()
      map.off('contextmenu', onMenu)
      box.removeEventListener('touchstart', onStartTouch)
      box.removeEventListener('touchmove', onMoveTouch)
      box.removeEventListener('touchend', stop)
      box.removeEventListener('touchcancel', stop)
      box.removeEventListener('click', onClick, { capture: true })
    }
  }, [map])

  useEffect(() => {
    if (!spot || towns) return
    let gone = false
    setFailed(false)
    loadTowns().then(
      (list) => !gone && setTowns(list),
      () => !gone && setFailed(true),
    )
    return () => {
      gone = true
    }
  }, [spot, towns])

  const place = useMemo(() => (spot && towns ? placeAt(towns, spot) : null), [spot, towns])

  // Beside the spot, where nothing covers it, and along with the map when it moves.
  useLayoutEffect(() => {
    if (!spot) return
    const put = () => {
      const menu = menuRef.current
      if (!menu || !markRef.current) return
      const { x, y } = map.project([spot.lon, spot.lat])
      const { clientWidth: width, clientHeight: height } = map.getContainer()
      markRef.current.style.transform = `translate(${x}px, ${y}px)`
      const left = x + 12 + menu.offsetWidth > width - 8 ? x - 12 - menu.offsetWidth : x + 12
      const top = y + 8 + menu.offsetHeight > height - inset.bottom - 8 ? y - 8 - menu.offsetHeight : y + 8
      menu.style.transform = `translate(${Math.round(Math.max(inset.left + 8, left))}px, ${Math.round(top)}px)`
    }
    put()
    map.on('move', put)
    map.on('resize', put)
    return () => {
      map.off('move', put)
      map.off('resize', put)
    }
  }, [map, spot, place, failed, inset])

  useEffect(() => {
    if (!spot) return
    const onDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setSpot(null)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setSpot(null)
      map.getCanvas().focus({ preventScroll: true })
    }
    window.addEventListener('pointerdown', onDown, { capture: true })
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onDown, { capture: true })
      window.removeEventListener('keydown', onKey)
    }
  }, [map, spot])

  const ready = place !== null
  useEffect(() => {
    if (ready) buttonRef.current?.focus({ preventScroll: true })
  }, [ready, spot])

  if (!spot) return null
  return (
    <>
      <i className="spot" ref={markRef} />
      <div className="startmenu" ref={menuRef}>
        <button
          type="button"
          ref={buttonRef}
          disabled={!place}
          onClick={() => {
            if (place) onStart(place)
            setSpot(null)
          }}
        >
          <b>Live or work near here</b>
          <small>
            {place ? `Nearest town: ${place.label}` : failed ? 'The list of towns did not load.' : towns ? 'No US town is near this spot.' : 'Finding the nearest town.'}
          </small>
        </button>
      </div>
    </>
  )
}
