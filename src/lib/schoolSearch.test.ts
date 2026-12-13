import { describe, expect, it } from 'vitest'

import { payOf, schools, states } from '../data/files'
import { findSchools, findStates } from './schoolSearch'
import { shortName } from './programs'

const accounting = new Map(payOf('accounting').map((row) => [row.school, row.year4 ?? row.year1]))
const find = (typed: string) => findSchools(schools.values(), typed, (id) => accounting.get(id)).map((school) => shortName(school.name))

describe('the field over the list', () => {
  it('returns every unique official name first even in an unrelated major', () => {
    const names = new Map<string, number>()
    for (const { name } of schools.values()) names.set(name, (names.get(name) ?? 0) + 1)
    const misses = [...schools.values()].filter(({ id, name }) =>
      names.get(name) === 1 && findSchools(schools.values(), name, (key) => accounting.get(key))[0]?.id !== id,
    )
    expect(misses.map(({ name }) => name)).toEqual([])
  })

  it('puts official names and familiar abbreviations ahead of higher-paying word matches', () => {
    for (const [typed, expected] of [
      ['New York University', 'New York University'], ['The University of the South', 'The University of the South'],
      ['NYU', 'New York University'], ['UCLA', 'University of California-Los Angeles'],
      ['M.I.T.', 'Massachusetts Institute of Technology'], ['uc berkeley', 'University of California-Berkeley'],
      ['UIUC', 'University of Illinois Urbana-Champaign'], ['Virginia Tech', 'Virginia Polytechnic Institute and State University'],
    ]) expect(find(typed)[0], typed).toBe(expected)
  })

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
