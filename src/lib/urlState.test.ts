import { describe, expect, it } from 'vitest'

import { WHOLE_US } from './programs'
import { START, hides, isWhole, readState, writeState, type AppState } from './urlState'

describe('the address', () => {
  it('gives back what was written', () => {
    const state: AppState = { ...START, major: 'computer-science', from: { label: "Coeur d'Alene, ID", lat: 47.694, lon: -116.79 }, miles: 250, view: 'rate', focus: 'ID', band: 2, school: '240268', order: { by: 'miles', up: false }, last: 'net', hide: true, spread: 'admits' }
    expect(readState(writeState(state))).toEqual(state)
    expect(readState(writeState(START))).toEqual(START)
    expect(readState(writeState({ ...START, hide: false }))).toEqual({ ...START, hide: false })
    expect(writeState(START)).toBe('#major=accounting')
    // What the chart measures is in the address only when it is not pay 4 years out.
    expect(writeState({ ...START, spread: 'year1' })).toBe('#major=accounting&spread=year1')
    expect(readState('#spread=debt').spread).toBe('year4')
  })

  it.each(['', '#', '#major=../x&miles=7&at=a,b&from=x&school=<b>&sort=lat-up&nopay=1', '#miles=1e9&at=99,400&from=Nowhere, ZZ', '#%E0%A4%A'])('opens on the example for %s', (hash) => {
    expect(readState(hash)).toEqual(START)
  })

  it.each(['about', 'data', 'credits'] as const)('opens the %s page from a link, and keeps the search behind it', (view) => {
    const state: AppState = { ...START, major: 'music', view, school: '240453' }
    expect(writeState(state)).toBe(`#major=music&view=${view}&school=240453`)
    expect(readState(writeState(state))).toEqual(state)
    expect(readState('#view=About').view).toBe('near')
  })

  it('opens on the whole US, and keeps a place from an older link', () => {
    expect(isWhole(START)).toBe(true)
    const old = readState('#major=accounting&from=La+Crosse%2C+WI&at=43.825%2C-91.225&miles=100')
    expect(old.from).toEqual({ label: 'La Crosse, WI', lat: 43.825, lon: -91.225 })
    expect([isWhole(old), hides(old)]).toEqual([false, false])
    expect(isWhole({ ...old, miles: WHOLE_US })).toBe(true)
    expect(hides(START)).toBe(true)
    expect(hides({ ...START, hide: false })).toBe(false)
  })

  it('shares a comparison of up to four different schools in the chosen order', () => {
    const state = readState('#compare=240444,240444,123,240268,no,123456,123457,123458&table=open')
    expect(state.compare).toEqual(['240444', '240268', '123456', '123457'])
    expect(state.comparing).toBe(true)
    expect(readState(writeState(state))).toEqual(state)
    expect(readState('#compare=no&table=open')).toEqual(START)
  })

  it('shares major choices only for a particular school without opening two dialogs', () => {
    const state = readState('#view=school&school=240444&majors=accounting,nursing,nursing,../x,computer-science,english,art&compare=240444&table=open')
    expect(state.majorTable).toEqual(['accounting', 'nursing', 'computer-science', 'english'])
    expect(state.comparing).toBe(false)
    expect(readState(writeState(state))).toEqual(state)
    expect(readState('#majors=accounting,nursing').majorTable).toBeNull()
    expect(writeState({ ...state, view: 'near' })).not.toContain('majors=')
  })

  it('keeps the state filter separate from the starting place', () => {
    const local = readState('#major=accounting&from=La+Crosse%2C+WI&at=43.825,-91.225&miles=100&state=MN')
    expect(local.focus).toBe('MN')
    expect(readState('#pay=4').band).toBe(4)
    for (const pay of ['0', '5', '1.5', '']) expect(readState('#pay=' + pay).band).toBeNull()
    expect(readState(writeState(local))).toEqual(local)
    expect(writeState({ ...START, focus: 'PR' })).toBe('#major=accounting&state=PR')
    for (const code of ['WI1', 'w', 'constructor', '']) expect(readState('#state=' + code).focus).toBeNull()
  })

  it('keeps the metro area of a place, and takes only a code for one', () => {
    const state: AppState = { ...START, from: { label: 'La Crosse, WI', lat: 43.825, lon: -91.225, area: 29100 } }
    expect(writeState(state)).toContain('&area=29100')
    expect(readState(writeState(state))).toEqual(state)
    for (const area of ['0', '291', '29100x', '-2910', '00000']) expect(readState(`${writeState(state).replace('29100', area)}`).from).toEqual({ label: 'La Crosse, WI', lat: 43.825, lon: -91.225 })
  })

  it('keeps what the last column shows, and takes only a choice it has', () => {
    expect(writeState({ ...START, last: 'net' })).toBe('#major=accounting&last=net')
    expect(readState('#last=tuition_out&sort=tuition_out-up')).toMatchObject({ last: 'tuition_out', order: { by: 'tuition_out', up: true } })
    for (const last of ['year4', 'Net', 'constructor', '']) expect(readState(`#last=${last}`).last).toBe('in_state')
  })

  it('opens the page of a school only with a school', () => {
    expect(readState('#view=school&school=240444')).toMatchObject({ view: 'school', school: '240444' })
    expect(readState('#view=school').view).toBe('near')
  })
})
