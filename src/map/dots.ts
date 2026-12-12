// The schools on the map, drawn by MapLibre: one icon each in a symbol layer, so the map moves
// them with its own drawing and no code runs for each school while it pans or zooms.
//
// Schools of one town are moved apart by some pixels, worked out when a zoom ends. The icon's
// offset holds them, so while the map zooms they keep the gap they had, as they did when the
// dots were SVG. The SVG over the map keeps the start of a search and the school pressed or
// under the pointer, with its ring.

import type { Map as MapLibreMap } from 'maplibre-gl'

import { mapStep, type Metric } from '../lib/explore'
import type { Near } from '../lib/programs'
import type { Theme } from '../lib/theme'
import { token } from '../lib/tokens'
import { small } from '../ui/Dot'

/** What a dot shows: a range of pay, a school of the list of all majors, or a school with no figure. A gap is the start of a search: room the town names keep clear of, drawn by the SVG. */
export type DotKind = `${'pay' | 'ramp'}-${1 | 2 | 3 | 4}` | 'plain' | 'none' | 'gap'

/** The size of the dots: many schools get smaller ones, so a large city is not one blob. */
export const dotRadius = (schools: number): number => (schools > 300 ? 4 : schools > 60 ? 5.5 : 8)

/** The radius a school's dot is drawn at: a little smaller on the map of all majors. */
export const drawnRadius = (r: number, all: boolean): number => (all ? r - 1 : r)

/** How far from its center a dot can be pressed: a little outside its edge. */
export const reach = (drawn: number): number => drawn + 4

export function dotKind(program: Near, all: boolean, metric: Metric = 'pay'): DotKind {
  const step = mapStep(program, all, metric)
  if (step === null || step === 'plain') return step ?? 'none'
  return `${metric === 'pay' ? 'pay' : 'ramp'}-${step}` as DotKind
}

/** The name of a dot's picture in the map's style. The theme is in it, so a new theme draws new ones. */
export const iconName = (theme: Theme, kind: DotKind, drawn: number): string => `dot:${theme}:${kind}:${drawn}`

/** The properties of each school's feature. */
export interface DotProperties {
  /** The school's id. None for the start of a search. */
  school?: string
  kind: DotKind
  icon: string
  /** How far the dot is moved from its school, in pixels, across and down. Two numbers, not a pair: the map hands a pair to its layout as text. */
  dx: number
  dy: number
  /** In another state than the one picked: the dot is faint and cannot be pressed. */
  faint: boolean
  /** Higher is drawn over lower: schools with a figure over those without, faint ones under all. */
  order: number
}

export function dotFeatures(
  near: readonly Near[],
  by: readonly [number, number][],
  { all, focus, r, theme, start, metric }: { metric?: Metric; all: boolean; focus: string | null; r: number; theme: Theme; start: [number, number] | null },
): GeoJSON.FeatureCollection<GeoJSON.Point, DotProperties> {
  const drawn = drawnRadius(r, all)
  const features = near.map((program, i): GeoJSON.Feature<GeoJSON.Point, DotProperties> => {
    const kind = dotKind(program, all, metric)
    const faint = focus !== null && program.state !== focus
    return {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [program.lon, program.lat] },
      properties: { school: program.id, kind, icon: iconName(theme, kind, drawn), dx: by[i]?.[0] ?? 0, dy: by[i]?.[1] ?? 0, faint, order: (faint ? 0 : 2) + (kind === 'none' ? 0 : 1) },
    }
  })
  if (start) {
    features.push({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: start },
      properties: { kind: 'gap', icon: iconName(theme, 'gap', drawn), dx: 0, dy: 0, faint: false, order: -1 },
    })
  }
  return { type: 'FeatureCollection', features }
}

/** The circle of the distance, as a shape the map fills and outlines. */
export const ringFeatures = (ring: readonly [number, number][] | null): GeoJSON.FeatureCollection<GeoJSON.Polygon> => ({
  type: 'FeatureCollection',
  features: ring ? [{ type: 'Feature', geometry: { type: 'Polygon', coordinates: [[...ring, ring[0]]] }, properties: {} }] : [],
})

/** Pictures are drawn at twice their size, so they are sharp on a fine screen. */
const RATIO = 2

/** Draws the picture of a dot the map asks for by name, in the colors of the theme in its name. False for a name that is not a dot's. */
export function addDotImage(map: MapLibreMap, name: string): boolean {
  const [what, theme, kind, size] = name.split(':') as [string, Theme, DotKind, string]
  if (what !== 'dot' || (theme !== 'dark' && theme !== 'light')) return false
  const drawn = Number(size)
  const half = reach(drawn)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = Math.ceil(half * 2 * RATIO)
  const context = canvas.getContext('2d')
  if (!context) return false
  context.scale(RATIO, RATIO)
  if (kind !== 'gap') {
    // The same marks as Dot.tsx and the dot classes of app.css draw in the list and the key.
    context.beginPath()
    context.arc(half, half, kind === 'none' ? small(drawn) : drawn, 0, Math.PI * 2)
    context.fillStyle = token(kind === 'none' ? '--gv-ink-3' : kind === 'plain' ? '--gv-ink-2' : `--${kind}`, theme)
    context.fill()
    if (kind !== 'none') {
      context.lineWidth = 1.5
      context.strokeStyle = token('--gv-surface', theme)
      context.stroke()
    }
  }
  map.addImage(name, context.getImageData(0, 0, canvas.width, canvas.height), { pixelRatio: RATIO })
  return true
}
