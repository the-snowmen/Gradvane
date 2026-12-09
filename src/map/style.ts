// A quiet base map drawn from OpenFreeMap's vector tiles (OpenMapTiles schema, no key).
// The schools are not in it: MapView.tsx draws them over the map.

import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from 'maplibre-gl'

import type { Theme } from '../lib/theme'
import { paletteFor } from './palette'

const BASE = 'openmaptiles'
const NAME: ExpressionSpecification = ['coalesce', ['get', 'name:en'], ['get', 'name']]
/** Where the dots are on the map. Set from code, after they have been moved apart. */
export const DOTS = 'dots'
export const NO_DOTS: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] }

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

export function createMapStyle(theme: Theme, start: string, dots: GeoJSON.FeatureCollection): StyleSpecification {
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
    {
      // Letters no one sees, where the schools are. The names of towns move out of their way.
      id: DOTS,
      type: 'symbol',
      source: DOTS,
      layout: { 'text-field': 'O', 'text-font': REGULAR, 'text-size': ['get', 'size'], 'text-allow-overlap': true, 'text-padding': 0 },
      paint: { 'text-opacity': 0 },
    },
  ]

  return {
    version: 8,
    name: theme === 'light' ? 'Gradvane day' : 'Gradvane night',
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: { [BASE]: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' }, [DOTS]: { type: 'geojson', data: dots } },
    layers,
  }
}
