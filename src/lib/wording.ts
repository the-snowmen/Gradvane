// Sentences that change with the figures. A part between ** marks is bold.

import type { AdmissionGroup, Major, Program, UsWork, WorkPay } from '../data/types'
import { money } from './pay'
import { withPay, type Near } from './programs'
import { lowerFirst } from './words'

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six']
const ORDER = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth']

/**
 * "13 schools have data for it. 12 show earnings." `where` is "within 100 miles" or "in Wisconsin", or
 * empty where the fields beside it say it.
 */
export function countLine(near: readonly Near[], where: string): string {
  if (near.length === 0) return `**No school** ${where || 'here'} has data for it.`
  if (where) where = ` ${where}`
  const paid = withPay(near)
  if (near.length === 1) return `**1 school**${where} has data for it. It ${paid ? 'shows' : 'does not show'} earnings.`
  const shown = paid === near.length ? 'All show' : paid === 0 ? 'None show' : paid === 1 ? '1 shows' : `${paid} show`
  return `**${near.length} schools**${where} have data for it. ${shown} earnings.`
}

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
export const campusLine = ({ campuses, states, year4 }: Program): string | null =>
  campuses > 1 && year4 !== null ? `Covers ${campuses} campuses, ${states} ${states === 1 ? 'state' : 'states'}` : null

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

/** What the list's note says about the figures. */
export const FIGURES =
  'Median: half earn more and half earn less. For graduates with a bachelor’s degree who had federal aid, in 2024 dollars. They may work anywhere now. 1 and 4 years out are different classes, so the gap is not a raise.'

/** Miles as the list shows them. */
export const milesText = (miles: number): string => (miles < 0.5 ? '<1' : String(Math.round(miles)))

export const admitsText = (admits: number): string => `admits ${Math.round(admits * 100)}%`
