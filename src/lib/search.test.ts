import { describe, expect, it } from 'vitest'

import { majors, schools, states, towns } from '../data/files'
import { boldParts, findMajors } from './majorSearch'
import { findTowns, placeAt, stateOf, townOf } from './placeSearch'
import { lettersOff } from './words'

const first = (typed: string): string | undefined => findMajors(majors, typed)[0]?.name
const town = (typed: string): string | undefined => findTowns(towns, schools.values(), states, typed)[0]?.label

describe('finding a major', () => {
  it('finds the three majors of the mockup, in its order, and then the rest of the family the words name', () => {
    const found = findMajors(majors, 'information sci')
    expect(found.slice(0, 3).map((major) => major.name)).toEqual(['Computer science', 'Information systems', 'Computer and information sciences and support services, other'])
    expect(found.length).toBeGreaterThan(3)
    expect(found.slice(3).every((major) => /information sci/i.test(major.family))).toBe(true)
  })

  it('finds the majors of a federal family by the family\'s name, after the majors of that name', () => {
    const found = findMajors(majors, 'visual and performing').map((major) => major.name)
    expect(found.slice(0, 2)).toEqual(['Visual and performing arts, general', 'Visual and performing arts, other'])
    expect(found).toContain('Music')
    expect(found).toHaveLength(majors.filter((major) => major.family === 'Visual and performing arts').length)
    // A major's own name still comes first, and a family does not stand in the way of a typing mistake.
    expect(first('music')).toBe('Music')
    expect(findMajors(majors, 'acounting').map((major) => major.name)).toEqual(['Accounting'])
    expect(new Set(found).size).toBe(found.length)
  })

  it.each([
    ['computer science', 'Computer science'],
    ['comp sci', 'Computer science'],
    ['CS', 'Computer science'],
    ['software engineer', 'Computer science'],
    ['cpa', 'Accounting'],
    ['Computer and Information Sciences, General', 'Computer science'],
  ])('%s finds %s', (typed, name) => expect(first(typed)).toBe(name))

  it.each([
    ['acounting', 'Accounting'],
    ['accuonting', 'Accounting'],
    ['psycology', 'Psychology'],
    ['nurse', 'Nursing'],
  ])('%s, a typing mistake or another form, finds %s', (typed, name) => expect(first(typed)).toContain(name))

  it('puts every major first for its own name, which the field holds when it is opened again', () => {
    for (const major of majors) expect(first(major.name)).toBe(major.name)
  })
  it('finds nothing for a word no name has', () => expect(findMajors(majors, 'zzzz')).toEqual([]))

  it('lists every major, the most taught with pay first, when nothing is typed', () => {
    const all = findMajors(majors, '  ')
    expect(all).toHaveLength(majors.length)
    expect(all[0].with_pay).toBe(Math.max(...majors.map((major) => major.with_pay)))
  })

  it('marks the starts of the words that were typed', () => {
    expect(boldParts('Computer and Information Sciences, General', 'information sci')).toEqual(['Computer and ', 'Information', ' ', 'Sci', 'ences, General'])
    expect(boldParts('Accounting', 'nursing')).toEqual(['Accounting'])
  })
})

describe('finding a town', () => {
  it.each([
    ['la cros', 'La Crosse, WI'],
    ['lacrosse', 'La Crosse, WI'],
    ['madison', 'Madison, WI'],
    ['madison al', 'Madison, AL'],
    ['Portland, Ore', 'Portland, OR'],
    ['portland maine', 'Portland, ME'],
    ['st paul', 'St. Paul, MN'],
    ['saint paul', 'St. Paul, MN'],
    ['new york', 'New York, NY'],
    ['charleston west virginia', 'Charleston, WV'],
    ['nashville', 'Nashville, TN'],
    ['honolulu', 'Honolulu, HI'],
    ['san francisco', 'San Francisco, CA'],
  ])('%s finds %s', (typed, label) => expect(town(typed)).toBe(label))

  it('finds nothing for an empty text or a made-up name', () => {
    expect(town('')).toBeUndefined()
    expect(town('qqqqq')).toBeUndefined()
  })

  it('puts a town first for its own label, which the field holds when it is opened again', () => {
    for (const label of ['Madison, WI', 'La Crosse, WI', 'St. Paul, MN', 'Washington, DC', 'Los Angeles, CA']) expect(town(label)).toBe(label)
  })
  it('lists a place once, and no more than eight', () => {
    const labels = findTowns(towns, schools.values(), states, 'washington').map((place) => place.label)
    expect(new Set(labels).size).toBe(labels.length)
    expect(labels).toHaveLength(8)
  })

  it('cuts a label into town and state', () => {
    const place = { label: 'La Crosse, WI', lat: 0, lon: 0 }
    expect([townOf(place), stateOf(place)]).toEqual(['La Crosse', 'WI'])
  })
})

it('counts the letters that differ', () => {
  expect(lettersOff('nursing', 'nursing', 2)).toBe(0)
  expect(lettersOff('nursing', 'nusring', 2)).toBe(1)
  expect(lettersOff('nursing', 'nrsing', 2)).toBe(1)
  expect(lettersOff('nursing', 'history', 2)).toBe(3)
})

describe('a spot on the map', () => {
  it('is the start itself, with the name of the nearest town', () => {
    // Dodgeville is in Iowa County, which is part of the Madison metro area.
    expect(placeAt(towns, { lat: 42.961234, lon: -90.131234 })).toEqual({ label: 'Dodgeville, WI', lat: 42.961, lon: -90.131, area: 31540 })
  })

  it('is nothing far out at sea', () => expect(placeAt(towns, { lat: 35, lon: -45 })).toBeNull())
})
