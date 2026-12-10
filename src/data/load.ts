// Reads the files in public/data. Each is asked for once; a failed one can be asked for again.

import { unpack, type Aid, type Areas, type Campus, type Cost, type Downloads, type ListCost, type Major, type Pay, type School, type SchoolFile, type StateWork, type States, type Table, type Taught, type Town, type UsWork } from './types'

const waiting = new Map<string, Promise<unknown>>()

function once<T>(path: string, shape: (file: unknown) => T, folder = 'data'): Promise<T> {
  let found = waiting.get(path) as Promise<T> | undefined
  if (!found) {
    found = fetch(`${import.meta.env.BASE_URL}${folder}/${path}`).then(async (response) => {
      if (!response.ok) throw new Error(`${path}: ${response.status}`)
      return shape(await response.json())
    })
    found.catch(() => waiting.delete(path))
    waiting.set(path, found)
  }
  return found
}

export interface Base {
  majors: Major[]
  schools: Map<string, School>
  states: States
}

export async function loadBase(): Promise<Base> {
  const [majors, schools, states] = await Promise.all([
    once('majors.json', (file) => file as Major[]),
    once('schools.json', (file) => new Map(unpack<School>(file as Table).map((school) => [school.id, school]))),
    once('states.json', (file) => file as States),
  ])
  return { majors, schools, states }
}

export const loadPay = (major: string): Promise<Pay[]> => once(`majors/${major}.json`, (file) => unpack<Pay>(file as Table))

export const loadSchool = (school: string): Promise<SchoolFile> =>
  once(`schools/${school}.json`, (file) => {
    const { campuses, cost, aid } = file as { campuses?: Campus[]; cost?: Cost; aid?: Aid }
    return { rows: unpack<Taught>(file as Table), campuses: campuses ?? [], cost: cost ?? null, aid: aid ?? null }
  })

/** Tuition and net price of every school, by its id. */
export const loadCosts = (): Promise<Map<string, ListCost>> => once('costs.json', (file) => new Map(unpack<ListCost>(file as Table).map((cost) => [cost.id, cost])))

/** A state's file. Only the 50 states and DC have one. */
export const loadWork = (state: string): Promise<StateWork> => once(`work/${state}.json`, (file) => file as StateWork)

export const loadUsWork = (): Promise<UsWork> => once('us.json', (file) => file as UsWork)

export const loadAreas = (): Promise<Areas> => once('areas.json', (file) => file as Areas)

export const loadTowns = (): Promise<Town[]> => once('towns.json', (file) => unpack<Town>(file as Table))

/** A ZIP code's latitude, longitude, state, and the code of its metro area or 0. */
export type Zip = [number, number, string, number]

/** The ZIP codes that start with a digit. */
export const loadZips = (digit: string): Promise<Record<string, Zip>> => once(`zips/${digit}.json`, (file) => file as Record<string, Zip>)

/** Where the whole tables are, for a link to one. */
export const DOWNLOADS = `${import.meta.env.BASE_URL}downloads/`

/** The newest release of the whole tables: each file with its size, its rows and its columns. */
export const loadDownloads = (): Promise<Downloads> => once('latest.json', (file) => file as Downloads, 'downloads')
