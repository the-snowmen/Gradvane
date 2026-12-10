// A quiet base map drawn from OpenFreeMap's vector tiles (OpenMapTiles schema, no key), with the
// circle of a search and the schools on top. dots.ts makes what those two show.

import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from 'maplibre-gl'

import type { Theme } from '../lib/theme'
import { token } from '../lib/tokens'
import { paletteFor } from './palette'

const BASE = 'openmaptiles'
const NAME: ExpressionSpecification = ['coalesce', ['get', 'name:en'], ['get', 'name']]
/** The schools, and the circle of the distance. Set from code. */
export const DOTS = 'dots'
export const RING = 'ring'
const NOTHING: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] }

/** What the map draws over the base map: the schools and the circle. */
export interface Overlay {
  dots: GeoJSON.FeatureCollection
  ring: GeoJSON.FeatureCollection
}
export const NO_OVERLAY: Overlay = { dots: NOTHING, ring: NOTHING }

const REGULAR = ['Noto Sans Regular']
const BOLD = ['Noto Sans Bold']

const roadClass = (...classes: string[]): ExpressionSpecification => [
  'all',
  ['match', ['get', 'class'], classes, true, false],
  ['!=', ['get', 'brunnel'], 'tunnel'],
]

/** The layers that name towns. The town a search starts from is left out: it has a label of its own. */
export const townFilters = (start: string): Record<string, ExpressionSpecification> => ({
  'place-small': ['all', ['match', ['get', 'class'], ['village', 'suburb'], true, false], ['!=', NAME, start]],
  'place-town': ['all', ['==', ['get', 'class'], 'town'], ['!=', NAME, start]],
  'place-city': ['all', ['==', ['get', 'class'], 'city'], ['!=', NAME, start]],
})

export function createMapStyle(theme: Theme, start: string, overlay: Overlay): StyleSpecification {
  const c = paletteFor(theme)
  const towns = townFilters(start)

  const placeLabel = (id: string, filter: ExpressionSpecification, minzoom: number, maxzoom: number, size: number, color: string, font = REGULAR): LayerSpecification => ({
    id,
    type: 'symbol',
    source: BASE,
    'source-layer': 'place',
    minzoom,
    maxzoom,
    filter,
    layout: { 'text-field': NAME, 'text-font': font, 'text-size': size, 'text-max-width': 8, 'text-padding': 4, 'text-variable-anchor': ['center', 'top', 'bottom', 'left', 'right'], 'text-radial-offset': 0.9, 'text-justify': 'auto', 'symbol-sort-key': ['coalesce', ['get', 'rank'], 99] },
    paint: { 'text-color': color, 'text-halo-color': c.halo, 'text-halo-width': 1.4 },
  })

  const road = (id: string, classes: string[], minzoom: number, color: string, width: number, close: number): LayerSpecification => ({
    id,
    type: 'line',
    source: BASE,
    'source-layer': 'transportation',
    minzoom,
    filter: roadClass(...classes),
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': color, 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], minzoom, 0.4, 12, width, 18, close] },
  })

  const layers: LayerSpecification[] = [
    { id: 'land', type: 'background', paint: { 'background-color': c.land } },
    { id: 'park', type: 'fill', source: BASE, 'source-layer': 'park', minzoom: 7, paint: { 'fill-color': c.green, 'fill-opacity': 0.6 } },
    // Under the water, so the lines that cross the Great Lakes do not show.
    {
      id: 'state-line',
      type: 'line',
      source: BASE,
      'source-layer': 'boundary',
      filter: ['all', ['match', ['get', 'admin_level'], [2, 4], true, false], ['!=', ['get', 'maritime'], 1]],
      paint: { 'line-color': c.boundary, 'line-width': ['case', ['==', ['get', 'admin_level'], 2], 1.6, 1] },
    },
    { id: 'water', type: 'fill', source: BASE, 'source-layer': 'water', paint: { 'fill-color': c.water } },
    {
      id: 'waterway',
      type: 'line',
      source: BASE,
      'source-layer': 'waterway',
      minzoom: 8,
      paint: { 'line-color': c.water, 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.6, 15, 2.5] },
    },
    road('road-minor', ['minor', 'service', 'tertiary'], 11, c.roadMinor, 0.8, 12),
    road('road-major', ['primary', 'secondary', 'trunk'], 8, c.roadMajor, 1.6, 18),
    road('motorway', ['motorway'], 6, c.motorway, 2.2, 22),
    {
      id: 'water-name',
      type: 'symbol',
      source: BASE,
      'source-layer': 'water_name',
      filter: ['==', ['geometry-type'], 'Point'],
      layout: { 'text-field': NAME, 'text-font': ['Noto Sans Italic'], 'text-size': 12, 'text-max-width': 6, 'text-letter-spacing': 0.08 },
      paint: { 'text-color': c.waterLabel, 'text-halo-color': c.water, 'text-halo-width': 1 },
    },
    placeLabel('place-small', towns['place-small'], 11, 16, 11, c.labelDim),
    placeLabel('place-town', towns['place-town'], 8.5, 15, 12, c.labelDim),
    {
      id: 'state-name',
      type: 'symbol',
      source: BASE,
      'source-layer': 'place',
      minzoom: 4,
      maxzoom: 9,
      filter: ['==', ['get', 'class'], 'state'],
      layout: { 'text-field': NAME, 'text-font': REGULAR, 'text-size': 11, 'text-transform': 'uppercase', 'text-letter-spacing': 0.18, 'text-max-width': 9 },
      paint: { 'text-color': c.labelDim, 'text-halo-color': c.halo, 'text-halo-width': 1 },
    },
    placeLabel('place-city', towns['place-city'], 5, 13, 12.5, c.label, BOLD),
    // The circle of the distance, over the names as it was when it was SVG: a light wash and a dashed line.
    { id: 'ring-fill', type: 'fill', source: RING, paint: { 'fill-color': token('--wash', theme), 'fill-antialias': false } },
    // A dash is counted in widths of the line: 5 pixels on, 5 off.
    { id: 'ring-line', type: 'line', source: RING, paint: { 'line-color': token('--gv-ink', theme), 'line-width': 1.5, 'line-dasharray': [5 / 1.5, 5 / 1.5] } },
    {
      // The schools, last, so they are over everything and the names of towns move out of their way.
      id: DOTS,
      type: 'symbol',
      source: DOTS,
      layout: {
        'icon-image': ['get', 'icon'],
        // A pair made of two numbers: "semiliteral" evaluates what is in it.
        'icon-offset': ['semiliteral', [['to-number', ['get', 'dx']], ['to-number', ['get', 'dy']]]],
        'icon-allow-overlap': true,
        'icon-padding': 0,
        'symbol-sort-key': ['get', 'order'],
      },
      paint: { 'icon-opacity': ['case', ['get', 'faint'], 0.2, 1] },
    },
  ]

  return {
    version: 8,
    name: theme === 'light' ? 'Gradvane day' : 'Gradvane night',
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      [BASE]: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
      [RING]: { type: 'geojson', data: overlay.ring },
      [DOTS]: { type: 'geojson', data: overlay.dots },
    },
    layers,
  }
}
