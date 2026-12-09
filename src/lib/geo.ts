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

/**
 * Moves points that are closer than `gap` apart, so each can be seen and pressed.
 * `fixed`, if there is one, stays where it is and pushes the others away. No point moves
 * farther than `most`, so a crowded city stays in its place. Points are looked up in a grid
 * of cells `gap` wide, so a thousand points take milliseconds.
 */
export function spread(points: readonly [number, number][], fixed: [number, number] | null, gap: number, most = gap * 2): [number, number][] {
  const out = points.map(([x, y]): [number, number] => [x, y])
  const push = (point: [number, number], dx: number, dy: number, i: number): void => {
    const [x, y] = [point[0] + dx - points[i][0], point[1] + dy - points[i][1]]
    const far = Math.hypot(x, y)
    const keep = far > most ? most / far : 1
    point[0] = points[i][0] + x * keep
    point[1] = points[i][1] + y * keep
  }
  // Cells of a grid `gap` wide, as one number: a pair closer than `gap` is in cells side by side.
  const key = (x: number, y: number): number => Math.floor(x / gap) * 65_536 + Math.floor(y / gap)
  const grid = new Map<number, number[]>()
  for (let round = 0; round < 60; round++) {
    // Where each point is at the start of the round. A pair that comes close during it is
    // found in the next one, and a round that moves nothing had an exact grid.
    grid.clear()
    out.forEach(([x, y], i) => {
      const found = grid.get(key(x, y))
      if (found) found.push(i)
      else grid.set(key(x, y), [i])
    })
    const before = out.map(([x, y]) => [x, y])
    for (let i = 0; i < out.length; i++) {
      const at = key(out[i][0], out[i][1])
      const near: number[] = []
      for (const dx of [-65_536, 0, 65_536]) for (const dy of [-1, 0, 1]) for (const j of grid.get(at + dx + dy) ?? []) if (j < i) near.push(j)
      near.sort((a, b) => a - b)
      for (const j of near) {
        let dx = out[i][0] - out[j][0]
        let dy = out[i][1] - out[j][1]
        if (Math.abs(dx) >= gap || Math.abs(dy) >= gap) continue
        let d = Math.hypot(dx, dy)
        if (d >= gap - 0.01) continue
        // Two points in one spot have no direction of their own, so each pair gets one.
        if (d < 0.1) [dx, dy, d] = [Math.cos(i * 2.4), Math.sin(i * 2.4), 1]
        const m = (gap - Math.min(d, gap)) / 2 + (d === 1 ? 0.5 : 0)
        push(out[i], (dx / d) * m, (dy / d) * m, i)
        push(out[j], (-dx / d) * m, (-dy / d) * m, j)
      }
      if (!fixed) continue
      const dx = out[i][0] - fixed[0]
      const dy = out[i][1] - fixed[1]
      const d = Math.hypot(dx, dy)
      if (d < gap + 2.99) {
        const m = gap + 3 - d
        push(out[i], d < 0.1 ? m : (dx / d) * m, d < 0.1 ? 0 : (dy / d) * m, i)
      }
    }
    // Points held back at the farthest they may go no longer count as moving.
    const moved = out.some(([x, y], i) => Math.abs(x - before[i][0]) + Math.abs(y - before[i][1]) > 0.02)
    if (!moved) break
  }
  return out
}
