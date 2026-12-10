import { AttributionControl, Map as MapLibreMap, NavigationControl, setWorkerUrl, type GeoJSONSource } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'

import type { Place } from '../data/types'
import { boundsOf, labelSpot, spread } from '../lib/geo'
import { stepOf } from '../lib/pay'
import { townOf } from '../lib/placeSearch'
import { hasFigure, type Near } from '../lib/programs'
import type { Theme } from '../lib/theme'
import { prefersReducedMotion, useMediaQuery } from '../lib/useMediaQuery'
import { SCORECARD } from '../lib/wording'
import { Dot } from '../ui/Dot'
import { SchoolTip } from '../ui/SchoolTip'
import { MapTip, PickBar, markSpotPicked, markTipClosed, tipWanted } from './MapTip'
import { StartMenu } from './StartMenu'
import { DOTS, NO_DOTS, createMapStyle, townFilters } from './style'

// MapLibre looks for its worker beside its own module, which a bundler moves.
// Naming the file makes Vite ship it and hand back where it ended up.
setWorkerUrl(workerUrl)

const CREDIT = `Data: ${SCORECARD}; Census Bureau; Bureau of Economic Analysis`

/** Parts of the map the panel, the key or the phone's header covers, in pixels. */
export interface Inset {
  top: number
  left: number
  bottom: number
}

interface Props {
  theme: Theme
  /** Where a search starts. Null for the whole US. */
  place: Place | null
  /** The circle of the distance, when there is one. */
  ring: [number, number][] | null
  /** What the map keeps in view. */
  area: [number, number][]
  near: readonly Near[]
  /** No major is picked: the dots are plain, and a small one is a school with no major to compare. */
  all?: boolean
  /** A state whose schools stand out. The others are faint. */
  focus: string | null
  /** The school that was pressed, and the one under the pointer. */
  selected: string | null
  pointed: string | null
  /** The federal name a school's figure is filed under, for a major with several. */
  filedUnder: (program: Near) => string | null
  inset: Inset
  onSelect: (id: string) => void
  onPoint: (id: string | null) => void
  /** A spot on the map was chosen to start from. */
  onStart: (place: Place) => void
  /** Whether the map may say that a spot on it can be chosen: on a wide screen, where the map has room for it. */
  tip: boolean
  /** A spot is being picked: a press of the map opens the menu of a right-click. */
  picking: boolean
  onCancelPick: () => void
}

export function MapView(props: Props) {
  const { theme, place, area, inset } = props
  const boxRef = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<MapLibreMap | null>(null)
  const [failed, setFailed] = useState(false)
  // The tip about choosing a spot shows on each visit until a spot is picked. Closed, it is gone for the visit.
  const [tipOn, setTipOn] = useState(tipWanted)
  const closeTip = useCallback(() => {
    markTipClosed()
    setTipOn(false)
  }, [])
  const spotPicked = useCallback(() => {
    markSpotPicked()
    setTipOn(false)
  }, [])
  const touch = useMediaQuery('(hover: none)')
  const applied = useRef({ theme, town: place ? townOf(place) : '' })
  // Read through a ref where the map is built, so it is built only once.
  const live = useRef(props)
  live.current = props

  const dotsRef = useRef(NO_DOTS)

  const areaRef = useRef(area)
  areaRef.current = area

  const padding = useCallback(() => {
    const now = live.current.inset
    const width = boxRef.current?.clientWidth ?? 1000
    const margin = width < 700 ? 14 : 40
    return { top: now.top + margin, right: margin, bottom: now.bottom + margin, left: now.left + margin }
  }, [])

  useEffect(() => {
    const container = boxRef.current
    if (!container) return
    let made: MapLibreMap
    try {
      made = new MapLibreMap({
        container,
        style: createMapStyle(applied.current.theme, applied.current.town, NO_DOTS),
        bounds: boundsOf(areaRef.current),
        fitBoundsOptions: { padding: padding() },
        minZoom: 2.5,
        maxZoom: 14,
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
      })
    } catch (error) {
      console.warn('The map could not start', error)
      setFailed(true)
      return
    }
    // A handle for the smoke test.
    Object.defineProperty(container, '__map', { value: made, configurable: true })
    made.touchZoomRotate.disableRotation()
    made.addControl(new NavigationControl({ showCompass: false }), 'top-right')
    made.addControl(new AttributionControl({ customAttribution: CREDIT }), 'bottom-right')
    // On a small map the credit is behind a button, and it starts open. Close it, or it covers the schools.
    const credit = container.querySelector('.maplibregl-ctrl-attrib')
    const closeCredit = () => {
      if (!credit?.classList.contains('maplibregl-compact-show')) return
      credit.classList.remove('maplibregl-compact-show')
      credit.removeAttribute('open')
      made.off('render', closeCredit)
    }
    made.on('render', closeCredit)
    made.once('idle', () => made.off('render', closeCredit))
    made.on('error', (event) => console.warn('Map error', event.error))
    setMap(made)
    return () => {
      made.remove()
      setMap(null)
    }
  }, [padding])

  useEffect(() => {
    if (!map) return
    const town = place ? townOf(place) : ''
    if (applied.current.theme !== theme) map.setStyle(createMapStyle(theme, town, dotsRef.current))
    else if (applied.current.town !== town) {
      const name = () => {
        const now = live.current.place
        for (const [layer, filter] of Object.entries(townFilters(now ? townOf(now) : ''))) if (map.getLayer(layer)) map.setFilter(layer, filter)
      }
      if (map.isStyleLoaded()) name()
      else map.once('idle', name)
    }
    applied.current = { theme, town }
  }, [map, theme, place])

  // Keep the whole circle, or the 48 states, in view, in the part of the map that nothing covers.
  const fitted = useRef<string | null>(null)
  useEffect(() => {
    if (!map) return
    const wanted = JSON.stringify([area[0], area.length, inset])
    const first = fitted.current === null
    if (fitted.current === wanted) return
    fitted.current = wanted
    map.fitBounds(boundsOf(area), { padding: padding(), duration: first || prefersReducedMotion() ? 0 : 500 })
  }, [map, area, inset, padding])

  return (
    <>
      <div className="map" ref={boxRef} role="region" aria-label="Map of the schools" />
      {map && createPortal(<Schools {...props} map={map} dotsRef={dotsRef} />, map.getCanvasContainer())}
      {map && <StartMenu map={map} inset={inset} onStart={props.onStart} onOpen={spotPicked} picking={props.picking} onCancel={props.onCancelPick} />}
      {map && props.picking && <PickBar touch={touch} onCancel={props.onCancelPick} />}
      {map && props.tip && tipOn && !props.picking && <MapTip touch={touch} onHide={closeTip} />}
      {failed && <p className="map-failed">The map cannot be shown in this browser. The list still works.</p>}
    </>
  )
}

/** The circle, the starting town and the schools, drawn over the map and moved with it. */
function Schools({ map, ring, place, near, all = false, focus, selected, pointed, filedUnder, inset, onSelect, onPoint, dotsRef }: Props & { map: MapLibreMap; dotsRef: RefObject<GeoJSON.FeatureCollection> }) {
  const ringRef = useRef<SVGPathElement>(null)
  const startRef = useRef<SVGGElement>(null)
  const nameRef = useRef<SVGTextElement>(null)
  const dotRefs = useRef(new Map<string, SVGGElement>())
  const tipRef = useRef<HTMLDivElement>(null)
  const pressedAt = useRef<[number, number]>([0, 0])

  // Many schools get smaller dots, so a large city is not one blob.
  const r = near.length > 300 ? 4 : near.length > 60 ? 5.5 : 8
  const shownId = pointed ?? selected
  const shown = near.find((program) => program.id === shownId) ?? null

  // Schools of one town are moved apart by a number of pixels that depends on the zoom only.
  const shifts = useRef<{ zoom: number; near: readonly Near[]; by: [number, number][] } | null>(null)

  const draw = useCallback(() => {
    const xy = (lon: number, lat: number): [number, number] => {
      const point = map.project([lon, lat])
      return [point.x, point.y]
    }
    const start = place ? xy(place.lon, place.lat) : null
    const spots = near.map((program) => xy(program.lon, program.lat))
    const zoom = map.getZoom()
    // While the map zooms, the dots keep the shifts they had: with a thousand of them, working
    // them out for every frame would make it stutter. They are worked out again when it stops.
    if (!shifts.current || shifts.current.near !== near || (shifts.current.zoom !== zoom && !map.isZooming())) {
      const apart = spread(spots, start, r * 2 + 3)
      shifts.current = { zoom, near, by: apart.map(([x, y], i) => [x - spots[i][0], y - spots[i][1]]) }
      const name = nameRef.current
      if (name && start) {
        const spot = labelSpot(start, name.getComputedTextLength(), apart, r)
        name.setAttribute('x', String(spot.x))
        name.setAttribute('y', String(spot.y))
      }
    }
    const { by } = shifts.current
    if (ring) ringRef.current?.setAttribute('d', `M${ring.map(([lon, lat]) => xy(lon, lat).map((v) => v.toFixed(1)).join(' ')).join('L')}Z`)
    if (start) startRef.current?.setAttribute('transform', `translate(${start.join(' ')})`)
    near.forEach((program, i) => {
      const [x, y] = [spots[i][0] + by[i][0], spots[i][1] + by[i][1]]
      dotRefs.current.get(program.id)?.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`)
      const tip = tipRef.current
      if (!tip || program.id !== shown?.id) return
      const { clientWidth: width, clientHeight: height } = map.getContainer()
      const [w, h] = [tip.offsetWidth, tip.offsetHeight]
      const [least, most] = [inset.left + 8, width - w - 8]
      // Beside the dot where there is room, else under it or over it.
      let [left, top] = [x + 18, y - 14]
      if (left > most) left = x - 18 - w
      if (left < least) {
        left = Math.max(least, Math.min(x - w / 2, most))
        top = y + 18 + h > height - inset.bottom ? y - 18 - h : y + 18
      }
      tip.style.transform = `translate(${Math.round(left)}px, ${Math.round(Math.max(inset.top + 4, top))}px)`
    })
  }, [map, ring, place, near, r, shown?.id, inset])

  // Tell the base map where the dots are, so its labels keep clear of them.
  useEffect(() => {
    const tell = () => {
      const points = [
        ...near.map((program, i) => ({ at: map.project([program.lon, program.lat]), by: shifts.current?.by[i] ?? [0, 0] })),
        ...(place ? [{ at: map.project([place.lon, place.lat]), by: [0, 0] }] : []),
      ]
      dotsRef.current = {
        type: 'FeatureCollection',
        features: points.map(({ at, by }) => {
          const { lng, lat } = map.unproject([at.x + by[0], at.y + by[1]])
          return { type: 'Feature', geometry: { type: 'Point', coordinates: [lng, lat] }, properties: { size: r * 2 + 4 } }
        }),
      }
      map.getSource<GeoJSONSource>(DOTS)?.setData(dotsRef.current)
    }
    tell()
    map.on('load', tell)
    map.on('zoomend', tell)
    return () => {
      map.off('load', tell)
      map.off('zoomend', tell)
    }
  }, [map, near, place, r, dotsRef])

  useLayoutEffect(() => {
    draw()
    map.on('move', draw)
    map.on('zoomend', draw)
    map.on('resize', draw)
    return () => {
      map.off('move', draw)
      map.off('zoomend', draw)
      map.off('resize', draw)
    }
  }, [map, draw])

  // Schools with a figure over those without, and the one that is pressed on top.
  const order = near.toSorted((a, b) => Number(a.id === shownId) - Number(b.id === shownId) || Number(hasFigure(a, all)) - Number(hasFigure(b, all)))

  return (
    <>
      <svg className="schools" aria-hidden="true">
        {ring && <path className="ring" ref={ringRef} />}
        {order.map((program) => (
          <g
            key={program.id}
            className={focus && program.state !== focus ? 'school is-faint' : 'school'}
            data-school={program.id}
            ref={(node) => {
              if (node) dotRefs.current.set(program.id, node)
              else dotRefs.current.delete(program.id)
            }}
            onPointerEnter={(event) => event.pointerType === 'mouse' && onPoint(program.id)}
            onPointerLeave={() => onPoint(null)}
            onPointerDown={(event) => {
              pressedAt.current = [event.clientX, event.clientY]
            }}
            onClick={(event) => {
              // A dot goes along when the map is dragged by it. That is not a press.
              if (Math.hypot(event.clientX - pressedAt.current[0], event.clientY - pressedAt.current[1]) < 5) onSelect(program.id)
            }}
          >
            <circle className="reach" r={r + 4} />
            <Dot step={!hasFigure(program, all) ? null : all ? 'plain' : stepOf(program.year4!)} r={all ? r - 1 : r} on={program.id === shownId} />
          </g>
        ))}
        {place && (
          <g ref={startRef}>
            <circle className="start" r="7" />
            <circle className="start-dot" r="2.5" />
            <text className="start-name" ref={nameRef}>
              {townOf(place)}
            </text>
          </g>
        )}
      </svg>
      {shown && (
        <div className="tip" ref={tipRef}>
          <SchoolTip program={shown} filed={filedUnder(shown)} all={all} />
        </div>
      )}
    </>
  )
}
