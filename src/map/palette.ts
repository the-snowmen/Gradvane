// The colors of the base map. Every one is a design token: the values are in
// styles/tokens.css, in a dark and a light version, and nowhere else.

import type { Theme } from '../lib/theme'
import { token } from '../lib/tokens'

/** The token for each part of the base map. */
export const PALETTE_TOKENS = {
  land: '--basemap-land',
  water: '--basemap-water',
  green: '--basemap-green',
  roadMinor: '--basemap-road-minor',
  roadMajor: '--basemap-road-major',
  motorway: '--basemap-motorway',
  label: '--basemap-label',
  labelDim: '--basemap-label-dim',
  halo: '--basemap-halo',
  waterLabel: '--basemap-water-label',
  boundary: '--basemap-boundary',
} as const

export type MapPalette = Record<keyof typeof PALETTE_TOKENS, string>

export const paletteFor = (theme: Theme): MapPalette =>
  Object.fromEntries(Object.entries(PALETTE_TOKENS).map(([part, name]) => [part, token(name, theme)])) as MapPalette
