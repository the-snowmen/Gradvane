import { describe, expect, it } from 'vitest'

import { payOf, schools, states } from '../data/files'
import { findSchools, findStates } from './schoolSearch'
import { shortName } from './programs'

const accounting = new Map(payOf('accounting').map((row) => [row.school, row.year4 ?? row.year1]))
const find = (typed: string) => findSchools(schools.values(), typed, (id) => accounting.get(id)).map((school) => shortName(school.name))

describe('the field over the list', () => {
  it('finds schools named so before schools in a town of that name', () => {
    const found = find('madison')
    expect(found.slice(0, 3)).toEqual(['UW-Madison', 'James Madison University', 'Herzing University-Madison'])
    const drew = found.indexOf('Drew University')
    expect(drew).toBeGreaterThan(2)
    expect(found.length).toBeLessThanOrEqual(30)
  })

  it('finds a school by the short name the list shows, and with a typing mistake', () => {
    expect(find('uw madison')[0]).toBe('UW-Madison')
    expect(find('marquete')).toContain('Marquette University')
    expect(find('x')).toEqual([])
  })

  it('finds states by name or code, and places beyond them', () => {
    expect(findStates(states, 'wis')).toEqual([{ code: 'WI', name: 'Wisconsin' }])
    expect(findStates(states, 'wi').map((state) => state.code)).toEqual(['WI'])
    expect(findStates(states, 'new').map((state) => state.code)).toEqual(['NH', 'NJ', 'NM', 'NY'])
    expect(findStates(states, 'puerto')).toEqual([{ code: 'PR', name: 'Puerto Rico' }])
  })
})
