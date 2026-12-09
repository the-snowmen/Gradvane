import { describe, expect, it } from 'vitest'

import { towns } from '../data/files'
import { START, readState, writeState, type AppState } from './urlState'

describe('the address', () => {
  it('gives back what was written', () => {
    const state: AppState = { major: 'computer-science', from: { label: "Coeur d'Alene, ID", lat: 47.694, lon: -116.79 }, miles: 250, view: 'rate', school: '240268', order: { by: 'miles', up: false }, hide: true }
    expect(readState(writeState(state))).toEqual(state)
    expect(readState(writeState(START))).toEqual(START)
  })

  it.each(['', '#', '#major=../x&miles=7&at=a,b&from=x&school=<b>&sort=lat-up&nopay=1', '#miles=1e9&at=99,400&from=Nowhere, ZZ', '#%E0%A4%A'])('opens on the example for %s', (hash) => {
    expect(readState(hash)).toEqual(START)
  })

  it('opens on the point the town list has for La Crosse', () => {
    const town = towns.find((t) => t.name === 'La Crosse' && t.state === 'WI')!
    expect([town.lat, town.lon]).toEqual([START.from.lat, START.from.lon])
  })
})
