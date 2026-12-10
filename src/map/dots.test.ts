// What the map's layer of schools is handed: one feature for each school, and one for the start.

import { describe, expect, it } from 'vitest'

import { payOf, schools } from '../data/files'
import type { Place } from '../data/types'
import { measured, programsOf, within } from '../lib/programs'
import { dotFeatures, dotKind, dotRadius, drawnRadius, iconName, reach, ringFeatures } from './dots'

const LA_CROSSE: Place = { label: 'La Crosse, WI', lat: 43.825, lon: -91.225 }
const near = within(measured(programsOf(payOf('accounting'), schools), LA_CROSSE), 100)

describe('the dots on the map', () => {
  it('show the range of pay, or a small dot for a school with no figure', () => {
    const kinds = near.map((program) => dotKind(program, false))
    expect(kinds.filter((kind) => kind === 'none')).toHaveLength(1)
    expect(kinds.every((kind) => /^pay-[1-4]$|^none$/.test(kind))).toBe(true)
    // UW-Eau Claire: $83,000, in the range from $70k to $90k.
    expect(dotKind(near.find((program) => program.id === '240268')!, false)).toBe('pay-2')
    expect(dotKind(near.find((program) => program.id === '240268')!, true)).toBe('plain')
  })

  it('are smaller when there are many, and can be pressed a little outside their edge', () => {
    expect([dotRadius(13), dotRadius(61), dotRadius(301)]).toEqual([8, 5.5, 4])
    expect([drawnRadius(4, false), drawnRadius(4, true)]).toEqual([4, 3])
    expect(reach(8)).toBe(12)
    expect(iconName('dark', 'pay-2', 8)).toBe('dot:dark:pay-2:8')
  })

  it('carry how far each one is moved, which state is picked, and the start of the search', () => {
    const by = near.map((_, i): [number, number] => [i, -i])
    const { features } = dotFeatures(near, by, { all: false, focus: 'WI', r: 8, theme: 'light', start: [LA_CROSSE.lon, LA_CROSSE.lat] })
    expect(features).toHaveLength(near.length + 1)
    const eau = features.find((feature) => feature.properties.school === '240268')!
    expect(eau.geometry.coordinates).toEqual([near.find((program) => program.id === '240268')!.lon, near.find((program) => program.id === '240268')!.lat])
    expect(eau.properties).toMatchObject({ kind: 'pay-2', icon: 'dot:light:pay-2:8', faint: false })
    const index = near.findIndex((program) => program.id === '240268')
    expect([eau.properties.dx, eau.properties.dy]).toEqual([index, -index])
    // Schools in Iowa and Minnesota are faint when Wisconsin is picked, and drawn under the others.
    const faint = features.filter((feature) => feature.properties.faint)
    expect(faint.length).toBeGreaterThan(0)
    expect(faint.every((feature) => near.find((program) => program.id === feature.properties.school)!.state !== 'WI')).toBe(true)
    expect(Math.max(...faint.map((feature) => feature.properties.order))).toBeLessThan(Math.min(...features.filter((feature) => feature.properties.school && !feature.properties.faint).map((feature) => feature.properties.order)))
    // The start has no school: town names keep clear of it, and it cannot be pressed.
    expect(features.at(-1)!.properties).toMatchObject({ kind: 'gap', dx: 0, dy: 0 })
    expect(features.at(-1)!.properties.school).toBeUndefined()
  })

  it('make a closed shape of the circle, and nothing without one', () => {
    const ring: [number, number][] = [[0, 0], [1, 0], [1, 1]]
    expect(ringFeatures(ring).features[0].geometry.coordinates[0]).toEqual([[0, 0], [1, 0], [1, 1], [0, 0]])
    expect(ringFeatures(null).features).toEqual([])
  })
})
