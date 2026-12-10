// Sentences that change with the figures. A part between ** marks is bold.

import type { AdmissionGroup, Campus, Cost, Major, Program, School, UsWork, WorkPay } from '../data/types'
import type { Last } from './order'
import { dollars, hundreds, money } from './pay'
import { hasFigure, shortName, withPay, type Near } from './programs'
import type { Measure } from './spread'
import { lowerFirst } from './words'

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six']
const ORDER = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth']

/**
 * A count of graduates as it is said. The source adds noise to its counts for privacy, so
 * a count is rounded and called "about": 145 is "about 150 graduates".
 */
export function aboutCount(counted: number): string {
  const rounded = counted >= 1000 ? Math.round(counted / 100) * 100 : counted >= 100 ? Math.round(counted / 10) * 10 : counted
  return `about ${rounded.toLocaleString('en-US')} ${rounded === 1 ? 'graduate' : 'graduates'}`
}

/** How many graduates a school's pay is for. Null when it shows no pay. */
export const countedLine = ({ counted, year4 }: Pick<Program, 'counted' | 'year4'>): string | null =>
  counted !== null && year4 !== null ? `Pay is for ${aboutCount(counted)}` : null

/**
 * "13 schools have data for it. 12 show earnings, for about 960 graduates." `where` is "within 100 miles" or "in Wisconsin", or
 * empty where the fields beside it say it.
 */
export function countLine(near: readonly Near[], where: string): string {
  if (near.length === 0) return `**No school** ${where || 'here'} has data for it.`
  if (where) where = ` ${where}`
  const paid = withPay(near)
  // The graduates behind the figures that are shown, all schools together.
  const counted = near.reduce((sum, program) => sum + (program.year4 === null ? 0 : (program.counted ?? 0)), 0)
  const people = counted > 0 ? `, for ${aboutCount(counted)}` : ''
  if (near.length === 1) return `**1 school**${where} has data for it. It ${paid ? 'shows' : 'does not show'} earnings${people}.`
  const shown = paid === near.length ? 'All show' : paid === 0 ? 'None show' : paid === 1 ? '1 shows' : `${paid} show`
  return `**${near.length} schools**${where} have data for it. ${shown} earnings${people}.`
}

/**
 * The same line for the list of all majors: "37 schools within 100 miles. 35 have a major with earnings to compare."
 * `where` is "within 100 miles", "in Wisconsin" or "in the US".
 */
export function allCountLine(near: readonly Pick<School, 'compared'>[], where: string): string {
  if (near.length === 0) return `**No school** ${where}.`
  const compared = near.filter((school) => school.compared > 0).length
  if (near.length === 1) return `**1 school** ${where}. It has ${compared ? 'a major' : 'no major'} with earnings to compare.`
  const have = compared === near.length ? 'All have' : compared === 0 ? 'None has' : compared === 1 ? '1 has' : `${compared.toLocaleString('en-US')} have`
  return `**${near.length.toLocaleString('en-US')} schools** ${where}. ${have} a major with earnings to compare.`
}

/** A school's count in the list of all majors, as its tip and the finder say it. */
export const aboveLine = ({ above, compared }: Pick<School, 'above' | 'compared'>): string =>
  compared === 0 ? 'No major with earnings to compare' : `${above} of ${compared} ${compared === 1 ? 'major' : 'majors'} above the US median`

export const offerLine = (offer: { miles: number; schools: number }): string =>
  `Within ${offer.miles} miles, ${offer.schools === 1 ? '1 school shows' : `${offer.schools} schools show`} earnings.`

/** Which federal names a major covers. Null for a major with one. */
export function coversLine(major: Major, near: readonly Near[]): string | null {
  const { codes } = major
  if (codes.length < 2) return null
  const names = codes.map(([, name]) => `**${name}**`)
  const list = names.length === 2 ? `${names[0]}, and ${names[1]}` : `${names.slice(0, -1).join('; ')}; and ${names.at(-1)}`
  const start = `Covers ${NUMBERS[codes.length] ?? codes.length} federal names: ${list}.`
  const paid = near.filter((program) => program.year4 !== null)
  if (paid.length === 0) return start
  const counts = codes.map(([code]) => paid.filter((program) => program.code === code).length)
  // The name a person would not expect is worth a count: any but the first.
  const at = counts.indexOf(Math.max(...counts.slice(1)), 1)
  if (counts[at] === 0) return start
  const all = counts[at] === paid.length
  if (paid.length === 1) return `${start} The school with earnings here uses the ${ORDER[at]}.`
  return `${start} ${all ? `All ${paid.length}` : `${counts[at]} of the ${paid.length}`} schools with earnings here ${!all && counts[at] === 1 ? 'uses' : 'use'} the ${ORDER[at]}.`
}

export interface StateCard {
  title: string
  /** The state's name and figure, and the figure of all states together when there is one. */
  place: string
  pay: string
  us: string | null
  /** Who the figures are for, and how the state compares. */
  who: string
  /** Shown when the card is opened. */
  ranges: string
  half: string | null
  prices: string | null
}

/** The 90% margin of error, said as the range it gives. */
const likely = (work: WorkPay): string => `${money(work.median - work.margin)} and ${money(work.median + work.margin)}`
const count = (people: number): string => people.toLocaleString('en-US')

/**
 * How pay in a state compares with all states together. A difference counts when it is
 * larger than the two margins of error taken together.
 */
export function against(work: WorkPay, us: WorkPay): string {
  const percent = Math.round((work.median / us.median - 1) * 100)
  const clear = Math.abs(work.median - us.median) > Math.hypot(work.margin, us.margin)
  return clear && percent !== 0 ? `About ${Math.abs(percent)}% ${percent > 0 ? 'higher' : 'lower'} than the US.` : 'No clear difference from the US.'
}

/** The figure of all states together that matches a state's: of the major itself, or of the same group of majors. */
export const usFigure = (major: Major, work: WorkPay, us: UsWork): WorkPay | null => (work.group ? us.groups[work.group] : us.majors[major.id]) ?? null

/** How far a price level is from the US average, which is 100: "about 6% below". Null when it rounds to none. */
const offAverage = (prices: number): string | null => {
  const off = Math.round(Math.abs(100 - prices))
  return off === 0 ? null : `about ${off}% ${prices < 100 ? 'below' : 'above'}`
}

/**
 * What prices do to pay in a state, and the price level of the place's own metro area.
 * Pay is of the whole state, so only the state's prices turn it into what it buys.
 */
export function pricesLine(median: number, state: { name: string; prices: number }, area: { name: string; prices: number } | null): string | null {
  const off = offAverage(state.prices)
  const inState = off && `Prices in ${state.name} are ${off} the US average, so this buys what ${money((median / state.prices) * 100)} buys at US average prices.`
  if (!area) return inState
  const there = offAverage(area.prices)
  // After the state's sentence, "the US average" is not said again.
  const inArea = `In the ${area.name} area prices are ${there ? (inState ? there : `${there} the US average`) : 'about the US average'}.`
  return inState ? `${inState} ${inArea}` : inArea
}

/**
 * Pay of young graduates who work in a state, beside the same people in all states.
 * `prices` is a price level, with the US at 100. `area` is the place's metro area, when it is in one.
 */
export function stateCard(major: Major, work: WorkPay, us: WorkPay | null, state: { name: string; prices: number }, area: { name: string; prices: number } | null = null): StateCard {
  const round = (pay: number): string => money(Math.round(pay / 5000) * 5000)
  const who = work.group ? `All ${work.group} majors, not ${lowerFirst(major.name)} alone.` : `${major.name} graduates.`
  return {
    title: `Working in ${state.name}, ages 24 to 28`,
    place: state.name,
    pay: money(work.median),
    us: us && money(us.median),
    who: us ? `${who} ${against(work, us)}` : who,
    ranges: `${state.name}: median likely between ${likely(work)}, from ${count(work.people)} people.${us ? ` All US: between ${likely(us)}, from ${count(us.people)} people.` : ''}`,
    half: work.half ? `Half earn between about **${round(work.half[0])} and ${round(work.half[1])}**. A quarter earn less, and a quarter earn more.` : null,
    prices: pricesLine(work.median, state, area),
  }
}

/**
 * Why there is no card of pay in the place a search starts from: too few graduates of the
 * major were in the Census sample of the state, or the place is a territory, which the
 * app has no sample of.
 */
export const noWorkLine = (major: Major, state: string, inSample: boolean): string =>
  inSample ? `Too few ${lowerFirst(major.name)} graduates in the Census sample to show pay in ${state}.` : `No pay for working in ${state} yet.`

/** What the admission chart shows, in one sentence. */
export function rateLine(counted: number, groups: readonly AdmissionGroup[]): string {
  if (counted === 0) return 'No college with data for it shows both earnings and an admission rate.'
  const [first, last] = [groups[0], groups.at(-1)]
  if (!first || !last || first === last) return 'Too few colleges at some admission rates to compare typical pay.'
  const percent = (share: number): string => `${Math.round(share * 100)}%`
  return `Typical pay 4 years out is **${money(first.typical)}** at colleges that admit under ${percent(first.to)} of applicants, and **${money(last.typical)}** at colleges that admit ${percent(last.from)} or more.`
}

export const rateNote = (major: Major): string =>
  `Typical is the median of the colleges’ own medians, 4 years after a bachelor’s degree, in 2024 dollars. ${major.admission.counted.toLocaleString('en-US')} of the ${major.admission.teach.toLocaleString('en-US')} colleges in the 50 states and DC with data for it are counted. The others show no earnings, share one figure between campuses, or have no admission rate.`

/** That a school's figure is for several campuses. Null when it is the school's own, or there is none. */
/** "Covers 2 campuses, 1 state", beside a school whose figure is shared. `all` is the list of all majors. */
export const campusLine = (program: Program, all = false): string | null =>
  program.campuses > 1 && hasFigure(program, all) ? `Covers ${program.campuses} campuses, ${program.states} ${program.states === 1 ? 'state' : 'states'}` : null

const listed = (names: readonly string[]): string => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`)

/**
 * Which campuses a school's figures cover, for its page: "Pay here is for 12 campuses together, in 8
 * states. Madison (this one), Brookfield and Kenosha in Wisconsin. Akron and Tampa in other states."
 * Null when the figures are the school's own. `stateName` gives a state's name for its two letters.
 */
export function campusesLine(school: Pick<School, 'id' | 'state'>, campuses: readonly Campus[], stateName: (code: string) => string): string | null {
  if (campuses.length < 2) return null
  // The source leaves a hyphen at the end of some names.
  const names = campuses.map(([, name]) => shortName(name).replace(/\s*-\s*$/, ''))
  // "Herzing University-Madison" and "Herzing University-Akron" are told apart by what follows the hyphen.
  let stem = names[0]
  const cutsWord = (name: string): boolean => !name.startsWith(stem) || (/\w$/.test(stem) && /^\w/.test(name.slice(stem.length)))
  while (stem && names.some(cutsWord)) stem = stem.slice(0, -1)
  stem = stem.replace(/[\s-]+$/, '')
  const said = (i: number): string => {
    const own = /^\s*-\s*(.+)$/.exec(names[i].slice(stem.length))?.[1] ?? names[i]
    return `${own}${campuses[i][0] === school.id ? ' (this one)' : ''}${campuses[i][3] ? '' : ' (closed)'}`
  }
  const at = (inState: boolean): string[] => campuses.flatMap(([, , state], i) => ((state === school.state) === inState ? [said(i)] : []))
  const states = new Set(campuses.map(([, , state]) => state))
  const start = `**Pay here is for ${campuses.length} campuses together, ${states.size === 1 ? `all in ${stateName(school.state)}` : `in ${states.size} states`}.**`
  if (states.size === 1) return `${start} ${listed(at(true))}.`
  const other = states.size === 2 ? stateName([...states].find((state) => state !== school.state)!) : 'other states'
  return `${start} ${listed(at(true))} in ${stateName(school.state)}. ${listed(at(false))} in ${other}.`
}

/** How far apart schools are for a major: lowest, the two that 8 of 10 schools are between, and highest. */
export const acrossLine = ([lowest, low, high, highest]: readonly number[]): string =>
  `8 of 10 schools have a median between **${money(low)} and ${money(high)}**. The lowest is ${money(lowest)} and the highest ${money(highest)}.`

/** Places a map of the 48 states leaves out, in the order a sentence names them. */
export const AWAY: Readonly<Record<string, string>> = {
  AK: 'Alaska',
  HI: 'Hawaii',
  PR: 'Puerto Rico',
  VI: 'the Virgin Islands',
  GU: 'Guam',
  AS: 'American Samoa',
  MP: 'the Northern Mariana Islands',
  FM: 'Micronesia',
  MH: 'the Marshall Islands',
  PW: 'Palau',
}

/** "27 more are in Alaska, Hawaii and Puerto Rico." Null when every school is in the 48 states. */
export function awayLine(programs: readonly { state: string }[]): string | null {
  const away = programs.filter((program) => program.state in AWAY)
  if (away.length === 0) return null
  const names = Object.keys(AWAY).filter((code) => away.some((program) => program.state === code)).map((code) => AWAY[code])
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
  return `${away.length} more ${away.length === 1 ? 'is' : 'are'} in ${list}.`
}

/** How many of a school's majors pay more than the US median for the major. */
export function schoolLine(above: number, counted: number): string {
  if (counted === 0) return 'No major here shows earnings and a US median to compare.'
  if (counted === 1) return `Its one major with earnings has a ${above ? 'higher' : 'lower'} median than the US median for the major, 4 years out.`
  return `**${above} of ${counted} majors** here ${above === 1 ? 'has' : 'have'} a higher median than the US median for the major, 4 years out.`
}

export function schoolNote(majors: number, paid: number): string {
  const shown = paid === 0 ? 'None show earnings' : paid === majors ? 'All show earnings' : paid === 1 ? '1 shows earnings' : `${paid} show earnings`
  return `${majors} ${majors === 1 ? 'major' : 'majors'}. ${shown}. This does not show that the school is the reason: students differ in test scores, family money and where they go to work.`
}

/** The five bands of family income the net price comes in, the lowest first. */
export const INCOMES = ['$30,000 or less', '$30,001 to $48,000', '$48,001 to $75,000', '$75,001 to $110,000', 'Over $110,000'] as const

/** What the card of a school's cost says. */
export interface CostCard {
  /** One, two or three figures, each with its name. */
  figures: { name: string; value: string }[]
  /** Who the figures are for, in a sentence or two. */
  who: string
  /** What graduates borrowed. Null when the source has no figure. */
  debt: string | null
  /** The net price for each band of family income, with its length as a share of the longest. A band the source holds back has no price. Empty when the source has none. */
  bands: { income: string; price: string | null; share: number }[]
  /** What stays behind "Details". */
  notes: string[]
}

/** A school's cost as the card says it. Null when it has no tuition, no net price and no debt figure. */
export function costCard(cost: Cost | null): CostCard | null {
  if (!cost) return null
  const { tuition_in: inState, tuition_out: outOfState, net, full, debt, finish } = cost
  const tuition = inState ?? outOfState
  if (tuition === undefined && net === undefined && debt === undefined) return null
  const figures: CostCard['figures'] = []
  // Both show when they differ. The card never guesses which one a reader pays.
  if (inState !== undefined && outOfState !== undefined && inState !== outOfState) figures.push({ name: 'In state', value: dollars(inState) }, { name: 'Out of state', value: dollars(outOfState) })
  else if (tuition !== undefined) figures.push({ name: 'Tuition and fees', value: dollars(tuition) })
  if (net !== undefined) figures.push({ name: 'Net price', value: hundreds(net) })
  const counted = cost.public ? 'in-state students' : 'students'
  const longest = Math.max(1, ...(cost.bands ?? []).map((price) => price ?? 0))
  return {
    figures,
    who: [tuition !== undefined && 'Tuition and fees before aid.', net !== undefined && `Net price is after grants, for ${counted} with federal aid.`].filter(Boolean).join(' '),
    // The source adds up the loans a student took, with no interest: what was borrowed, not what is owed now.
    debt: debt === undefined ? null : `Graduates who took federal loans borrowed a median of **${hundreds(debt)}** over the whole degree.`,
    bands: (cost.bands ?? []).map((price, i) => ({ income: INCOMES[i], price: price === null ? null : hundreds(price), share: Math.max(0, price ?? 0) / longest })),
    notes: [
      net !== undefined &&
        `Net price: what a year cost full-time, first-year students with federal aid after grants, with housing, food and books${full === undefined ? '' : ` (${dollars(full)} before grants)`}.${cost.public ? ' At a public college it counts in-state students only.' : ''}`,
      [tuition !== undefined && 'Tuition and fees are the published price of a year, before any aid.', finish !== undefined && `${Math.round(finish * 100)}% of full-time, first-time students finish within 6 years.`].filter(Boolean).join(' '),
      debt !== undefined && DEBT_NOTE,
    ].filter((note): note is string => Boolean(note)),
  }
}

/** What debt counts, as the source's documentation defines it. Behind "Details" on a school's card. */
export const DEBT_NOTE =
  'Debt: what a graduate who took federal student loans borrowed at this school, added up over the whole degree. It leaves out private loans, loans parents took, loans from an earlier school and interest. Graduates who did not borrow are not counted.'

/** What the list's note adds when its last column shows a cost. */
export const LAST_NOTES: Readonly<Record<Last, string | null>> = {
  in_state: null,
  net: 'Net price: a year after grants, for students with federal aid, in state at public colleges.',
  debt: 'Debt, for the whole degree: median federal loans of this major’s graduates at the school who borrowed.',
  debt_all: 'Debt, for the whole degree: median federal loans of all the school’s graduates who borrowed, whatever their major.',
  tuition_in: 'Tuition and fees for a year, before aid.',
  tuition_out: 'Tuition and fees for a year, before aid.',
}

/** What the list's note says about the figures. */
export const FIGURES =
  'Pay is for one year. Median: half earn more and half earn less. For graduates with a bachelor’s degree who had federal aid, in 2024 dollars. They may work anywhere now. 1 and 4 years out are different classes, so the gap is not a raise.'

/** What the note says in place of that under the list of all majors. */
export const ALL_FIGURES =
  'Above US median: how many of a school’s majors have a higher median pay 4 years out than the US median for the same major. Only majors that show earnings count. This does not show that the school is the reason.'

/**
 * What the chart of the spread draws: how many US schools its bars count, and which schools its dots are.
 * `listed` is null when every school is in the list, and the chart then has bars only.
 */
export function spreadLine(measure: Measure, counted: number, listed: number | null, where: string, major: string): string {
  const what = measure === 'year4' ? 'pay' : measure === 'year1' ? 'pay 1 year out' : 'pay and an admission rate'
  const schools = counted === 1 ? 'The one US school that shows' : `The ${counted} US schools that show`
  if (listed === null) return `${schools} ${what} for ${major}.`
  const dots = listed === 0 ? `None of them is ${where}.` : listed === 1 ? `Dot: the one ${where}.` : `Dots: the ${listed} ${where}.`
  return `Bars: ${schools[0].toLowerCase()}${schools.slice(1)} ${what}. ${dots}`
}

/** The name of the mark on the chart of admission rates: the school in the middle. */
export const halfAdmitLine = (rate: number): string => `Half of schools admit under ${Math.round(rate * 100)}%`

/** Miles as the list shows them. */
export const milesText = (miles: number): string => (miles < 0.5 ? '<1' : String(Math.round(miles)))

export const admitsText = (admits: number): string => `admits ${Math.round(admits * 100)}%`
