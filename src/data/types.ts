// The shapes of the files in public/data. docs/data.md says what each one holds.

export interface WorkPay {
  /** Set when the figure is for a group of majors, such as "computing". */
  group?: string
  people: number
  median: number
  margin: number
  /** Paired 90% margin for the difference from the matching US median. */
  differenceMargin?: number
  /** The 25th and 75th percentile. Left out when too uncertain. */
  half?: [number, number]
}

/** Pay of young graduates who work in one state, by the id of the major. From the state's own file. */
export type StateWork = Record<string, WorkPay>

/** The same for all states together: by the id of the major, and by the name of a group of majors. */
export interface UsWork {
  majors: Record<string, WorkPay>
  groups: Record<string, WorkPay>
}

export interface AdmissionGroup {
  from: number
  to: number
  colleges: number
  typical: number
}

export interface Major {
  id: string
  name: string
  /** Other words people search for. */
  also: string[]
  /** The federal family of the code the major is named for, in everyday words: "Visual and performing arts", "Business". */
  family: string
  /** Federal codes, each with its name. The first is the one the major is named for. */
  codes: [code: string, name: string][]
  schools: number
  with_pay: number
  with_pay1: number
  /** Among programs with no figure, schools where the source marks it unavailable instead of suppressed. */
  unavailable: { year1: string[]; year4: string[] }
  us: { year1: number | null; year4: number | null }
  /** Separate benchmarks for combined searches. A single line would mix fields. */
  byCode?: Record<string, Major['us']>
  schoolCodes?: Record<string, string>
  field?: string
  uncertain?: string[]
  inside?: number
  /** Minimum, approximate 10th and 90th percentiles, and maximum of reporting schools. */
  across: [number, number, number, number] | null
  admission: { teach: number; counted: number; groups: AdmissionGroup[] }
}

export interface School {
  id: string
  /** Federal reporting group. Branch campuses can share one program count. */
  opeid6: string
  name: string
  city: string
  state: string
  lat: number
  lon: number
  /** Share of applicants admitted, 0 to 1. */
  admits: number | null
  public: boolean
  /** Share of first-time, full-time students who graduate within six years. */
  finish: number | null
  /** The short name in the school's own .edu address. */
  alias: string | null
  /** How many campuses share the school's figures, and in how many states. */
  campuses: number
  states: number
  /** How many majors it teaches. */
  majors: number
  /** How many of them show pay 4 years out and have a US median for the major, and how many of those are above it. */
  compared: number
  above: number
}

/** One of a school's majors, from its own file. */
export interface Taught {
  major: string
  year1: number | null
  year4: number | null
  /** How many graduates the pay 4 years out is for. */
  counted: number | null
}

/** A campus that shares a school's figures: its id, name, state, and 1 when it is open. */
export type Campus = [id: string, name: string, state: string, open: 0 | 1]

/** What a year costs at a school and what its graduates owe. A figure the source does not have is left out. */
export interface Cost {
  /** Tuition and fees for a year, before aid: for a student from the state, and for one from outside it. */
  tuition_in?: number
  tuition_out?: number
  /** What a year cost after grants, with housing, food and books, for students with federal aid. */
  net?: number
  /** The net price by family income, the lowest income first. Null where the source holds one back. */
  bands?: (number | null)[]
  /** The cost of a year before grants. */
  full?: number
  /** Median federal debt of graduates who borrowed. */
  debt?: number
  /** Share of full-time, first-time students who finish within 6 years, 0 to 1. */
  finish?: number
  /** A public school: its net price counts in-state students only. */
  public: boolean
}

/**
 * The shares of a school's undergraduates in one year with a Pell grant and with a federal
 * loan, 0 to 1. Pay counts only graduates who had one or the other.
 */
export interface Aid {
  pell: number
  loan: number
}

/** A school's own file: its majors, the campuses in its reporting group when there are others, its cost and its students' federal aid. */
export interface SchoolFile {
  rows: Taught[]
  campuses: Campus[]
  cost: Cost | null
  aid: Aid | null
}

/** What the list can show in its last column for a school. From costs.json, read when it is asked for. */
export interface ListCost {
  id: string
  bands: (number | null)[] | null
  tuition_in: number | null
  tuition_out: number | null
  net: number | null
  /** Median federal debt of all the school's graduates who borrowed, whatever their major. */
  debt_all: number | null
}

/** A school's row for one major. */
export interface Pay {
  school: string
  code: string
  year1: number | null
  year4: number | null
  counted: number | null
  /** Percent working in state four years out, measured in 2019 and 2020. */
  in_state: number | null
  /** Median federal debt of the major's graduates there who borrowed. */
  debt: number | null
}

export interface States {
  price_year: number
  states: Record<string, { name: string; prices: number }>
}

/** Metro areas by their code: the first city of the name, the states it reaches into, and its price level with the US at 100. */
export interface Areas {
  price_year: number
  areas: Record<string, { name: string; states: string[]; prices: number }>
}

/** A school that teaches the chosen major. */
export interface Program extends School, Omit<Pay, 'school'>, Partial<Omit<ListCost, 'id'>> {}

/** Where a search starts. */
export interface Place {
  /** "La Crosse, WI" or "54601, WI". */
  label: string
  lat: number
  lon: number
  /** The code of the metro area it is in. Left out when it is in none. */
  area?: number
}

export interface Town {
  name: string
  state: string
  lat: number
  lon: number
  /** The code of its metro area, or 0. */
  area: number
}

/** A file that lists its column names once. */
export interface Table {
  columns: string[]
  rows: unknown[][]
}

export function unpack<T>(table: Table): T[] {
  return table.rows.map((row) => Object.fromEntries(table.columns.map((column, i) => [column, row[i]])) as T)
}

/** One of the whole tables the Data page offers as a file. */
export interface DownloadTable {
  id: string
  name: string
  /** What one row is: "One row per college". */
  per: string
  /** Where the file is, under downloads/. */
  file: string
  rows: number
  bytes: number
  sha256: string
  /** Each column with what it means. */
  columns: [string, string][]
}

/** downloads/latest.json: the newest release of the tables. */
export interface Downloads {
  /** The day the release is named after, in YYYY-MM-DD form. */
  release: string
  tables: DownloadTable[]
}
