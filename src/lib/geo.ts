const EARTH_MILES = 3958.8

/** Corners of the 48 states, as longitude and latitude. */
export const US48: [number, number][] = [
  [-124.8, 24.5],
  [-66.9, 49.4],
]
const rad = (degrees: number): number => (degrees * Math.PI) / 180
const deg = (radians: number): number => (radians * 180) / Math.PI

export interface Point {
  lat: number
  lon: number
}

/** Miles between two points in a straight line. */
export function milesBetween(a: Point, b: Point): number {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2
  return 2 * EARTH_MILES * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** Points on the circle of `miles` around a point, as longitude and latitude. */
export function circle(center: Point, miles: number, points = 120): [number, number][] {
  const d = miles / EARTH_MILES
  return Array.from({ length: points }, (_, i) => {
    const bearing = (2 * Math.PI * i) / points
    const lat = Math.asin(Math.sin(rad(center.lat)) * Math.cos(d) + Math.cos(rad(center.lat)) * Math.sin(d) * Math.cos(bearing))
    const lon = rad(center.lon) + Math.atan2(Math.sin(bearing) * Math.sin(d) * Math.cos(rad(center.lat)), Math.cos(d) - Math.sin(rad(center.lat)) * Math.sin(lat))
    return [deg(lon), deg(lat)]
  })
}

/** West, south, east and north of some points. */
export function boundsOf(points: readonly [number, number][]): [number, number, number, number] {
  const lons = points.map(([lon]) => lon)
  const lats = points.map(([, lat]) => lat)
  return [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)]
}

export interface LabelSpot {
  /** From the marked point to the middle of the label's baseline. */
  x: number
  y: number
}

/**
 * Where a label of some width goes near a marked point, so that it covers the fewest dots:
 * under it, over it, at a side, at a corner, or a little farther down or up.
 */
export function labelSpot(at: [number, number], width: number, dots: readonly [number, number][], r: number): LabelSpot {
  const side = width / 2 + 13
  const corner = width / 2 + 5
  const spots: LabelSpot[] = [
    { x: 0, y: 26 },
    { x: 0, y: -15 },
    { x: side, y: 5 },
    { x: -side, y: 5 },
    { x: corner, y: 20 },
    { x: -corner, y: 20 },
    { x: corner, y: -10 },
    { x: -corner, y: -10 },
    { x: 0, y: 38 },
    { x: 0, y: -27 },
  ]
  const covered = spots.map(({ x, y }) => {
    const [middle, base] = [at[0] + x, at[1] + y]
    return dots.filter(([dx, dy]) => Math.abs(dx - middle) < width / 2 + r && dy > base - 11 - r && dy < base + 3 + r).length
  })
  return spots[covered.indexOf(Math.min(...covered))]
}

/** The farthest a school's dot is moved from the school, in miles. */
export const MOST_MILES = 5

/**
 * How far spread may move a school's dot at a zoom, in pixels: twice the gap between dots, and no
 * more than MOST_MILES. Zoomed out to the whole US a mile is under a fifth of a pixel, so each dot
 * stays on its school, and a town on the coast is not pushed out to sea.
 */
export const mostShift = (gap: number, pixelsPerMile: number): number => Math.min(gap * 2, MOST_MILES * pixelsPerMile)

/**
 * Moves points that are closer than `gap` apart, so each can be seen and pressed.
 * `fixed`, if there is one, stays where it is and pushes the others away. No point moves
 * farther than `most`, so a crowded city stays in its place; under a pixel, none moves.
 * Points are looked up in a grid
 * of cells `gap` wide, so a thousand points take milliseconds. It runs when a zoom of the map
 * ends, so the points are kept in typed arrays and nothing is made anew for each point.
 */
export function spread(points: readonly [number, number][], fixed: [number, number] | null, gap: number, most = gap * 2): [number, number][] {
  if (most < 1) return points.map(([px, py]) => [px, py])
  const n = points.length
  // Where each point starts, where it is now, and where it was at the start of a round.
  const [fromX, fromY, x, y, beforeX, beforeY] = Array.from({ length: 6 }, () => new Float64Array(n))
  points.forEach(([px, py], i) => {
    fromX[i] = x[i] = px
    fromY[i] = y[i] = py
  })
  const push = (i: number, dx: number, dy: number): void => {
    const [ox, oy] = [x[i] + dx - fromX[i], y[i] + dy - fromY[i]]
    const far = Math.hypot(ox, oy)
    const keep = far > most ? most / far : 1
    x[i] = fromX[i] + ox * keep
    y[i] = fromY[i] + oy * keep
  }
  // Cells of a grid `gap` wide, as one number: a pair closer than `gap` is in cells side by side.
  const key = (px: number, py: number): number => Math.floor(px / gap) * 65_536 + Math.floor(py / gap)
  // Each cell holds the last point put in it, and each point the one put in before it.
  const first = new Map<number, number>()
  const after = new Int32Array(n)
  const near = new Int32Array(n)
  for (let round = 0; round < 60; round++) {
    // Where each point is at the start of the round. A pair that comes close during it is
    // found in the next one, and a round that moves nothing had an exact grid.
    first.clear()
    for (let i = 0; i < n; i++) {
      beforeX[i] = x[i]
      beforeY[i] = y[i]
      const cell = key(x[i], y[i])
      after[i] = first.get(cell) ?? -1
      first.set(cell, i)
    }
    for (let i = 0; i < n; i++) {
      const at = key(x[i], y[i])
      let found = 0
      for (const across of [-65_536, 0, 65_536]) {
        for (let down = -1; down <= 1; down++) {
          for (let j = first.get(at + across + down) ?? -1; j !== -1; j = after[j]) if (j < i) near[found++] = j
        }
      }
      // The points before this one, in their order, as the pairs were always taken.
      const before = near.subarray(0, found).sort()
      for (const j of before) {
        let dx = x[i] - x[j]
        let dy = y[i] - y[j]
        if (Math.abs(dx) >= gap || Math.abs(dy) >= gap) continue
        let d = Math.hypot(dx, dy)
        if (d >= gap - 0.01) continue
        // Two points in one spot have no direction of their own, so each pair gets one.
        if (d < 0.1) [dx, dy, d] = [Math.cos(i * 2.4), Math.sin(i * 2.4), 1]
        const m = (gap - Math.min(d, gap)) / 2 + (d === 1 ? 0.5 : 0)
        push(i, (dx / d) * m, (dy / d) * m)
        push(j, (-dx / d) * m, (-dy / d) * m)
      }
      if (!fixed) continue
      const dx = x[i] - fixed[0]
      const dy = y[i] - fixed[1]
      const d = Math.hypot(dx, dy)
      if (d < gap + 2.99) {
        const m = gap + 3 - d
        push(i, d < 0.1 ? m : (dx / d) * m, d < 0.1 ? 0 : (dy / d) * m)
      }
    }
    // Points held back at the farthest they may go no longer count as moving.
    let moved = false
    for (let i = 0; i < n && !moved; i++) moved = Math.abs(x[i] - beforeX[i]) + Math.abs(y[i] - beforeY[i]) > 0.02
    if (!moved) break
  }
  return Array.from({ length: n }, (_, i): [number, number] => [x[i], y[i]])
}
