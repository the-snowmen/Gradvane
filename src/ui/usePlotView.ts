import { useMemo, useRef, useState, type MouseEvent, type PointerEvent } from 'react'

import { along } from '../lib/axis'
import { MAX_ZOOM, nearbyPoints, plotScale, zoomScale, type Pair, type PlotPoint } from '../lib/costPlot'

interface View {
  factor: number
  cost: number
  pay: number
  source: readonly Pair[]
}

/** Zoom and pan change the viewport only. Changing the underlying pairs always starts at full scale. */
export function usePlotView(pairs: readonly Pair[], us: number | null, width: number, height: number, onPoint: (id: string | null) => void) {
  const [window, setWindow] = useState<View | null>(null)
  const view = window?.source === pairs ? window : null
  const [cluster, setCluster] = useState<PlotPoint[]>([])
  const drag = useRef<{ id: number; x: number; y: number; cost: number; pay: number } | null>(null)
  const moved = useRef(false)
  const touch = useRef(false)
  const left = 50
  const right = width - 22
  const top = 15
  const bottom = height - 25
  const factor = view?.factor ?? 1
  const xSteps = width < 350 ? 3 : width < 480 ? 4 : 6
  const ySteps = height < 210 ? 4 : 6
  const fullX = useMemo(() => plotScale(pairs.map((p) => p.cost), xSteps), [pairs, xSteps])
  const fullY = useMemo(() => plotScale([...pairs.map((p) => p.pay), ...(us === null ? [] : [us])], ySteps), [pairs, us, ySteps])
  const xScale = useMemo(() => zoomScale(fullX, factor, view?.cost ?? 0, xSteps), [fullX, factor, view, xSteps])
  const yScale = useMemo(() => zoomScale(fullY, factor, view?.pay ?? 0, ySteps), [fullY, factor, view, ySteps])
  const points = useMemo(() => pairs.filter(({ cost, pay }) =>
    cost >= xScale.low * 1000 && cost <= xScale.high * 1000 && pay >= yScale.low * 1000 && pay <= yScale.high * 1000,
  ).map((pair) => ({
    ...pair, x: along(pair.cost, xScale, left, right), y: along(pair.pay, yScale, bottom, top),
  })), [pairs, xScale, yScale, right, bottom])

  const center = { cost: (xScale.low + xScale.high) * 500, pay: (yScale.low + yScale.high) * 500 }
  const xRange = (xScale.high - xScale.low) * 1000
  const yRange = (yScale.high - yScale.low) * 1000
  const zoom = (level: number, target?: Pair) => {
    setCluster([])
    onPoint(null)
    if (level <= 1) {
      setWindow(null)
      return
    }
    // Zoom toward a visible point, even when the middle of the chart is empty.
    const distance = (pair: Pair) => ((pair.cost - center.cost) / xRange) ** 2 + ((pair.pay - center.pay) / yRange) ** 2
    const nearest = !target && level > factor && points.length ? points.reduce((a, b) => distance(a) < distance(b) ? a : b) : null
    const { cost, pay } = target ?? nearest ?? center
    setWindow({ source: pairs, factor: Math.min(level, MAX_ZOOM), cost, pay })
  }

  const pan = (dx: number, dy: number, start = center) => {
    setWindow({ source: pairs, factor, cost: start.cost + dx * xRange, pay: start.pay + dy * yRange })
    onPoint(null)
  }

  const hit = (event: MouseEvent<HTMLDivElement>, radius: number) => {
    const box = event.currentTarget.getBoundingClientRect()
    return nearbyPoints(points, event.clientX - box.left, event.clientY - box.top, radius)
  }
  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || event.button !== 0) return
    touch.current = event.pointerType !== 'mouse'
    moved.current = false
    if (factor === 1) return
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, ...center }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const start = drag.current
    if (start && start.id === event.pointerId) {
      const dx = event.clientX - start.x
      const dy = event.clientY - start.y
      if (!moved.current && Math.hypot(dx, dy) < 5) return
      moved.current = true
      pan(-dx / (right - left), dy / (bottom - top), start)
    } else if (!start && event.pointerType === 'mouse') onPoint(hit(event, 16)[0]?.school.id ?? null)
  }
  const up = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id === event.pointerId) drag.current = null
  }
  const click = (event: MouseEvent<HTMLDivElement>, select: (id: string) => void) => {
    if (moved.current) return
    const matches = hit(event, touch.current ? 16 : 10)
    onPoint(null)
    if (matches.length > 1) setCluster(matches)
    else if (matches.length) select(matches[0].school.id)
  }
  return {
    left, right, top, bottom, xScale, yScale, points, factor, zoom, pan, cluster, setCluster, click,
    gestures: { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up, onLostPointerCapture: up },
  }
}
