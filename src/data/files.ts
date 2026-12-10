// Reads public/data from disk, for the tests. The app uses load.ts.

import { readFileSync } from 'node:fs'
import path from 'node:path'

import { unpack, type Aid, type Areas, type Campus, type Cost, type Downloads, type ListCost, type Major, type Pay, type School, type StateWork, type States, type Table, type Taught, type Town, type UsWork } from './types'

const read = (file: string): unknown => JSON.parse(readFileSync(path.resolve(import.meta.dirname, '../../public/data', file), 'utf8'))

export const majors = read('majors.json') as Major[]
export const schools = new Map(unpack<School>(read('schools.json') as Table).map((school) => [school.id, school]))
export const states = (read('states.json') as States).states
export const towns = unpack<Town>(read('towns.json') as Table)
export const payOf = (id: string): Pay[] => unpack<Pay>(read(`majors/${id}.json`) as Table)
export const taughtAt = (id: string): Taught[] => unpack<Taught>(read(`schools/${id}.json`) as Table)
export const campusesOf = (id: string): Campus[] => (read(`schools/${id}.json`) as { campuses?: Campus[] }).campuses ?? []
export const costOf = (id: string): Cost | null => (read(`schools/${id}.json`) as { cost?: Cost }).cost ?? null
export const aidOf = (id: string): Aid | null => (read(`schools/${id}.json`) as { aid?: Aid }).aid ?? null
export const costs = new Map(unpack<ListCost>(read('costs.json') as Table).map((cost) => [cost.id, cost]))
export const workIn = (state: string): StateWork => read(`work/${state}.json`) as StateWork
export const usWork = read('us.json') as UsWork
export const areas = read('areas.json') as Areas
export const majorOf = (id: string): Major => majors.find((major) => major.id === id)!

/** The folder of the whole tables, and what latest.json says is in it. */
export const DOWNLOADS = path.resolve(import.meta.dirname, '../../public/downloads')
export const downloads = JSON.parse(readFileSync(path.join(DOWNLOADS, 'latest.json'), 'utf8')) as Downloads
