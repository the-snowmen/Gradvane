import { AttributionControl, Map as MapLibreMap, NavigationControl, setWorkerUrl, type GeoJSONSource, type MapMouseEvent } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'

import type { Major, Place } from '../data/types'
import { boundsOf, labelSpot, milesBetween, mostShift, spread } from '../lib/geo'
import { LABELS, mapStep, metricText, type Metric } from '../lib/explore'
import { townOf } from '../lib/placeSearch'
import type { Near } from '../lib/programs'
import type { Theme } from '../lib/theme'
import { prefersReducedMotion, useMediaQuery } from '../lib/useMediaQuery'
import { useSize } from '../lib/useSize'
import { Icon } from '../ui/Icon'
import { SCORECARD } from '../lib/wording'
import { Dot } from '../ui/Dot'
import { SchoolMark, useSchoolMarks } from '../ui/SchoolMarks'
import { SchoolTip } from '../ui/SchoolTip'
import { MapTip, PickBar, markSpotPicked, markTipClosed, tipWanted } from './MapTip'
import { Regions } from './Regions'
import { StartMenu } from './StartMenu'
import { addDotImage, dotFeatures, dotRadius, drawnRadius, reach, ringFeatures } from './dots'
import { DOTS, NO_OVERLAY, RING, createMapStyle, townFilters, type Overlay } from './style'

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
  major: Major | null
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
  metric: Metric
  onRegion?: (code: string) => void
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
  const size = useSize(boxRef)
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

  // What the map draws over the base map, kept for a new style when the theme changes.
  const overlayRef = useRef<Overlay>(NO_OVERLAY)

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
        style: createMapStyle(applied.current.theme, applied.current.town, NO_OVERLAY),
        bounds: boundsOf(areaRef.current),
        fitBoundsOptions: { padding: padding() },
        minZoom: 1,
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
    // The dots' pictures are drawn when the map first needs them, in the colors of the theme in their name.
    made.setMissingStyleImageResolver((id) => {
      addDotImage(made, id)
    })
    setMap(made)
    return () => {
      made.remove()
      setMap(null)
    }
  }, [padding])

  useEffect(() => {
    if (!map) return
    const town = place ? townOf(place) : ''
    if (applied.current.theme !== theme) map.setStyle(createMapStyle(theme, town, overlayRef.current))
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

  // A fixed-width panel can leave very different amounts of map as the window resizes.
  const [west, south, east, north] = useMemo(() => boundsOf(area), [area])
  const fit = useCallback((animate: boolean) => {
    if (!map) return
    map.fitBounds([west, south, east, north], { padding: padding(), duration: animate && !prefersReducedMotion() ? 500 : 0 })
  }, [map, west, south, east, north, padding])
  const previousSize = useRef(size)
  const previousLeft = useRef(inset.left)
  const [moved, setMoved] = useState(false)
  useEffect(() => {
    if (!map || !size.width || !size.height) return
    map.resize()
    const resizing = previousLeft.current !== inset.left && previousLeft.current > 0 && inset.left > 0
    fit(previousSize.current === size && !resizing)
    previousLeft.current = inset.left
    previousSize.current = size
    setMoved(false)
    const onMove = () => setMoved(true)
    map.on('movestart', onMove)
    return () => {
      map.off('movestart', onMove)
    }
  }, [map, fit, inset, size])

  return (
    <>
      <div className="map" ref={boxRef} role="region" aria-label="Map of the schools" />
      <div className="map-corner">
        {map && !moved && !props.picking && props.onRegion && (
          <Regions schools={props.near} all={!!props.all} metric={props.metric} onFocus={props.onRegion} />
        )}
        {map && props.tip && tipOn && !props.picking && !props.selected && !props.pointed && <MapTip touch={touch} onHide={closeTip} />}
      </div>
      {map && moved && !props.picking && (
        <button type="button" className="btn btn--icon map-reset" title="Reset map view" aria-label="Reset map view" onClick={() => {
          fit(true)
          setMoved(false)
        }}>
          <Icon name="reset" size={18} />
        </button>
      )}
      {map && createPortal(<Schools {...props} map={map} overlayRef={overlayRef} />, map.getCanvasContainer())}
      {map && <StartMenu map={map} inset={inset} onStart={props.onStart} onOpen={spotPicked} picking={props.picking} onCancel={props.onCancelPick} />}
      {map && props.picking && <PickBar touch={touch} onCancel={props.onCancelPick} />}
      {failed && <p className="map-failed">The map cannot be shown in this browser. The list still works.</p>}
    </>
  )
}

/**
 * Over the map, and moved with it: the town a search starts from, and the school pressed or under
 * the pointer, with its ring and its label. The circle and the other schools are layers of the
 * map (dots.ts), so the map moves them and no code runs for each school while it pans or zooms.
 */
function Schools({ map, theme, ring, place, near, major, all = false, metric, focus, selected, pointed, filedUnder, inset, picking, onSelect, onPoint, overlayRef }: Props & { map: MapLibreMap; overlayRef: RefObject<Overlay> }) {
  const startRef = useRef<SVGGElement>(null)
  const nameRef = useRef<SVGTextElement>(null)
  const shownRef = useRef<SVGGElement>(null)
  const tipRef = useRef<HTMLDivElement>(null)
  const marksRef = useRef<SVGGElement>(null)
  const marks = useSchoolMarks()
  const marked = useMemo(() => near.filter((row) => marks.has(row.id) && (!focus || focus === row.state)), [near, marks, focus])

  const r = dotRadius(near.length)
  const drawn = drawnRadius(r, all)
  const shownId = pointed ?? selected
  const shown = near.find((program) => program.id === shownId) ?? null

  // How far each school's dot is moved from it, in pixels, by its id. Schools of one town are
  // moved apart by a number of pixels that depends on the zoom only: it is worked out when a
  // zoom ends, and while the map zooms the dots keep the gaps they had. No dot is moved farther
  // than MOST_MILES from its school, so zoomed out each one sits on its school.
  const shifts = useRef(new Map<string, [number, number]>())

  // What the handlers of the pointer read, so they are not added again for every change.
  const live = useRef({ near, drawn, focus, picking, onPoint, onSelect })
  live.current = { near, drawn, focus, picking, onPoint, onSelect }

  // Move the schools of one town apart at this zoom, put the name of the town where they leave
  // room, and hand the dots to the map.
  const settle = useCallback(() => {
    const xy = (lon: number, lat: number): [number, number] => {
      const point = map.project([lon, lat])
      return [point.x, point.y]
    }
    const start = place ? xy(place.lon, place.lat) : null
    const spots = near.map((program) => xy(program.lon, program.lat))
    // Pixels in a mile at the middle of the map, from a tenth of a degree north.
    const { lng, lat } = map.getCenter()
    const mile = (xy(lng, lat)[1] - xy(lng, lat + 0.1)[1]) / milesBetween({ lat, lon: lng }, { lat: lat + 0.1, lon: lng })
    const apart = spread(spots, start, r * 2 + 3, mostShift(r * 2 + 3, mile))
    const by = apart.map(([x, y], i): [number, number] => [Math.round((x - spots[i][0]) * 10) / 10, Math.round((y - spots[i][1]) * 10) / 10])
    shifts.current = new Map(near.map((program, i) => [program.id, by[i]]))
    const name = nameRef.current
    if (name && start) {
      const spot = labelSpot(start, name.getComputedTextLength(), apart, r)
      name.setAttribute('x', String(spot.x))
      name.setAttribute('y', String(spot.y))
    }
    overlayRef.current = { ...overlayRef.current, dots: dotFeatures(near, by, { all, metric, focus, r, theme, start: place ? [place.lon, place.lat] : null }) }
    map.getSource<GeoJSONSource>(DOTS)?.setData(overlayRef.current.dots)
  }, [map, near, place, r, all, metric, focus, theme, overlayRef])

  // Before the drawing below, so it moves the pressed dot by the gaps of this zoom.
  useLayoutEffect(() => {
    settle()
    map.on('load', settle)
    map.on('zoomend', settle)
    return () => {
      map.off('load', settle)
      map.off('zoomend', settle)
    }
  }, [map, settle])

  useEffect(() => {
    overlayRef.current = { ...overlayRef.current, ring: ringFeatures(ring) }
    const set = () => map.getSource<GeoJSONSource>(RING)?.setData(overlayRef.current.ring)
    set()
    map.on('load', set)
    return () => {
      map.off('load', set)
    }
  }, [map, ring, overlayRef])

  // Only project the start, the selection and saved or compared schools during a pan.
  const draw = useCallback(() => {
    if (place) {
      const at = map.project([place.lon, place.lat])
      startRef.current?.setAttribute('transform', `translate(${at.x.toFixed(1)} ${at.y.toFixed(1)})`)
    }
    marked.forEach((row, i) => {
      const at = map.project([row.lon, row.lat])
      const [dx, dy] = shifts.current.get(row.id) ?? [0, 0]
      marksRef.current?.children[i]?.setAttribute('transform', `translate(${(at.x + dx).toFixed(1)} ${(at.y + dy).toFixed(1)})`)
    })
    if (!shown) return
    const at = map.project([shown.lon, shown.lat])
    const [dx, dy] = shifts.current.get(shown.id) ?? [0, 0]
    const [x, y] = [at.x + dx, at.y + dy]
    shownRef.current?.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`)
    const tip = tipRef.current
    if (!tip) return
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
  }, [map, place, shown, inset, marked])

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
  }, [map, draw, metric])

  // The school under a point of the map: the nearest one whose dot reaches it. Faint ones cannot be pressed.
  useEffect(() => {
    const box = map.getCanvasContainer()
    const canvas = map.getCanvas()
    const schoolAt = (x: number, y: number): string | null => {
      if (!map.getLayer(DOTS)) return null
      const { near: now, drawn: size, focus: state } = live.current
      const most = reach(size)
      let found: string | null = null
      let nearest = most
      for (const feature of map.queryRenderedFeatures([[x - most, y - most], [x + most, y + most]], { layers: [DOTS] })) {
        const id = feature.properties.school as string | undefined
        const program = id === undefined ? undefined : now.find((one) => one.id === id)
        if (!program || (state && program.state !== state)) continue
        const at = map.project([program.lon, program.lat])
        const [dx, dy] = shifts.current.get(program.id) ?? [0, 0]
        const far = Math.hypot(at.x + dx - x, at.y + dy - y)
        if (far <= nearest) [found, nearest] = [program.id, far]
      }
      return found
    }
    let last: string | null = null
    const point = (id: string | null) => {
      canvas.style.cursor = id && !live.current.picking ? 'pointer' : ''
      if (id === last) return
      last = id
      live.current.onPoint(id)
    }
    // A mouse only: a finger has no pointer that rests on a dot.
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      const { left, top } = box.getBoundingClientRect()
      point(schoolAt(event.clientX - left, event.clientY - top))
    }
    const onLeave = () => point(null)
    // The map sends a click only when the pointer did not move the map in between.
    const onClick = (event: MapMouseEvent) => {
      const id = schoolAt(event.point.x, event.point.y)
      if (id) live.current.onSelect(id)
    }
    box.addEventListener('pointermove', onMove)
    box.addEventListener('pointerleave', onLeave)
    map.on('click', onClick)
    return () => {
      box.removeEventListener('pointermove', onMove)
      box.removeEventListener('pointerleave', onLeave)
      map.off('click', onClick)
      canvas.style.cursor = ''
    }
  }, [map])

  return (
    <>
      <svg className="schools" aria-hidden="true">
        <g ref={marksRef}>
          {marked.map((row) => (
            <g key={row.id}>
              <Dot step={mapStep(row, all, metric)} ramp={metric !== 'pay'} r={drawn} />
              <SchoolMark id={row.id} status={marks.get(row.id)!} r={drawn} />
            </g>
          ))}
        </g>
        {shown && (
          <g ref={shownRef} className="school-on" data-school={shown.id}>
            <Dot step={mapStep(shown, all, metric)} ramp={metric !== 'pay'} r={drawn} on />
          </g>
        )}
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
          <SchoolTip program={shown} major={major} filed={filedUnder(shown)} all={all} />
          {metric !== 'pay' && (metric !== 'admits' || shown.admits === null) && <span>{LABELS[metric]} · {metricText(shown, metric)}</span>}
        </div>
      )}
    </>
  )
}
