// Sentences that change with the figures. A part between ** marks is bold.

import type { AdmissionGroup, Aid, Campus, Cost, Major, Program, School, UsWork, WorkPay } from '../data/types'
import type { Last } from './order'
import { admissionPercent, dollars, money } from './pay'
import { hasFigure, hasPay, shortName, withPay, type Near } from './programs'
import { lowerFirst } from './words'

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six']

/** The source of the pay figures, as the notes and the map's credit name it. */
export const SCORECARD = 'College Scorecard, October 2026'

/** A figure with a few words beside it, as the panel shows counts: "13 · schools teach it". */
export interface Stat {
  value: string
  label: string
}
const ORDER = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth']

/**
 * A count of graduates as it is said. The source adds noise to its counts for privacy, so
 * a count is rounded and called "about": 145 is "about 150 graduates".
 */
export function aboutCount(counted: number): string {
  const rounded = roundCount(counted)
  return `about ${rounded.toLocaleString('en-US')} ${rounded === 1 ? 'graduate' : 'graduates'}`
}

const roundCount = (counted: number): number => (counted >= 1000 ? Math.round(counted / 100) * 100 : counted >= 100 ? Math.round(counted / 10) * 10 : counted)

/** How many graduates a school's pay is for, and which: those who had federal aid. Null when it shows no pay. */
export const countedLine = ({ counted, year4 }: Pick<Program, 'counted' | 'year4'>): string | null =>
  counted !== null && year4 !== null ? `Four-year pay is for ${aboutCount(counted)} with federal aid` : null

/** The counts over the list: "13 · schools teach it", "12 · show pay", "About 550 · graduates with federal aid". No graduates when none show pay. */
export function countStats(near: readonly Near[]): Stat[] {
  const paid = withPay(near)
  // A reporting group can have several campuses and more than one field in a combined major.
  const seen = new Set<string>()
  let counted = 0
  for (const program of near) {
    if (program.year4 === null || program.counted === null) continue
    const key = `${program.opeid6 ?? program.id}:${program.code}`
    if (seen.has(key)) continue
    seen.add(key)
    counted += program.counted
  }
  const stats: Stat[] = [
    { value: near.length.toLocaleString('en-US'), label: near.length === 1 ? 'school teaches it' : 'schools teach it' },
    { value: paid.toLocaleString('en-US'), label: paid === 1 ? 'shows pay' : 'show pay' },
  ]
  if (counted > 0) {
    const people = roundCount(counted) === 1 ? 'graduate' : 'graduates'
    const period = near.some((p) => p.year4 === null && p.year1 !== null) ? ' at 4 years' : ''
    stats.push({ value: `About ${roundCount(counted).toLocaleString('en-US')}`, label: `${people} with federal aid${period}` })
  }
  return stats
}

/** The counts at the top of the sheet on a phone, shorter: "13 schools", "12 show pay". */
export function sheetStats(near: readonly Near[]): Stat[] {
  const [schools, paid] = countStats(near)
  return [{ ...schools, label: near.length === 1 ? 'school' : 'schools' }, paid]
}

/** The same for the list of all majors: "37 schools", "35 have majors to compare". */
export function allSheetStats(near: readonly Pick<School, 'compared'>[]): Stat[] {
  const [schools, compared] = allCountStats(near)
  return [schools, { ...compared, label: compared.value === '1' ? 'has majors to compare' : 'have majors to compare' }]
}

/** The same for the list of all majors: "37 · schools", "35 · have a major with earnings to compare". */
export function allCountStats(near: readonly Pick<School, 'compared'>[]): Stat[] {
  const compared = near.filter((school) => school.compared > 0).length
  return [
    { value: near.length.toLocaleString('en-US'), label: near.length === 1 ? 'school' : 'schools' },
    { value: compared.toLocaleString('en-US'), label: `${compared === 1 ? 'has' : 'have'} a major with earnings to compare` },
  ]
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
  const paid = near.filter(hasPay)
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
  /**
   * Who the figures are for, in parts a line may break between. The first is the major and
   * may break anywhere; the others stay whole.
   */
  who: readonly string[]
  /** The state's figure, and the figure of all states together when there is one. */
  pay: string
  us: string | null
  /** How the state compares with the US, in a few words. Null when the US has no figure. */
  compared: string | null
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
 * larger than the paired margin of error for the difference.
 */
export function against(work: WorkPay, us: WorkPay): string {
  const percent = Math.round((work.median / us.median - 1) * 100)
  const clear = work.differenceMargin !== undefined && Math.abs(work.median - us.median) > work.differenceMargin
  return clear && percent !== 0 ? `About ${Math.abs(percent)}% ${percent > 0 ? 'higher' : 'lower'}` : 'No clear difference'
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
  return {
    title: `Working in ${state.name}`,
    // "From any school": the figure is of where people work, not of where they studied.
    who: [work.group ? `All ${work.group} majors` : `${major.field ?? major.name} graduates`, 'from any school,', 'ages 24 to 28'],
    pay: money(work.median),
    us: us && money(us.median),
    compared: us && against(work, us),
    ranges: `${state.name}: median likely between ${likely(work)}, from ${count(work.people)} people.${us ? ` All states: between ${likely(us)}, from ${count(us.people)} people.` : ''}`,
    half: work.half ? `Half earn between about **${round(work.half[0])} and ${round(work.half[1])}**. A quarter earn less, and a quarter earn more.` : null,
    prices: pricesLine(work.median, state, area),
  }
}

/** Distinguish missing crosswalks from sample size and precision failures. */
export function noWorkLine(major: Major, state: string, inSample: boolean, code: string): string {
  if (!inSample) return `No pay for working in ${state} yet.`
  if (!major.field) return `Gradvane hasn’t matched ${lowerFirst(major.name)} to a Census field.`
  if (major.uncertain?.includes(code)) return `The Census estimate for ${lowerFirst(major.field)} in ${state} is too uncertain to show.`
  return `Too few ${lowerFirst(major.field)} graduates in the Census sample to show pay in ${state}.`
}

/**
 * What the admission chart shows, in three figures: typical pay where few get in, where most
 * get in, and how many colleges count. A sentence instead when there is nothing to compare.
 */
export function rateSummary(counted: number, groups: readonly AdmissionGroup[]): { stats: Stat[] } | { line: string } {
  if (counted === 0) return { line: 'No college with data for it shows both earnings and an admission rate.' }
  const [first, last] = [groups[0], groups.at(-1)]
  if (!first || !last || first === last) return { line: 'Too few colleges at some admission rates to compare typical pay.' }
  const percent = (share: number): string => `${Math.round(share * 100)}%`
  return {
    stats: [
      { value: money(first.typical), label: `typical pay where under ${percent(first.to)} get in` },
      { value: money(last.typical), label: `where ${percent(last.from)} or more get in` },
      { value: counted.toLocaleString('en-US'), label: counted === 1 ? 'college counted' : 'colleges counted' },
    ],
  }
}

/** What the admission view says under the chart, and what "Why" adds. */
export const CAUSE = 'This does not show that the college is the reason.'
export const CAUSE_WHY = 'Selective colleges enroll students with higher test scores and often more family money, and pay also depends on where graduates live.'

export const rateNote = (major: Major): string =>
  `Typical is the median of the colleges’ own medians, 4 years after a bachelor’s degree, in 2024 dollars. ${major.admission.counted.toLocaleString('en-US')} of the ${major.admission.teach.toLocaleString('en-US')} colleges in the 50 states and DC with data for it are counted. The others show no earnings, share one figure between campuses, or have no admission rate.`

/** That a school's figure is for several campuses. Null when it is the school's own, or there is none. */
/** "Reporting group · 2 campuses, 1 state", beside a school whose figure is shared. `all` is the list of all majors. */
export const campusLine = (program: Program, all = false): string | null =>
  program.campuses > 1 && hasFigure(program, all) ? `Reporting group · ${program.campuses} campuses, ${program.states} ${program.states === 1 ? 'state' : 'states'}` : null

const listed = (names: readonly string[]): string => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`)

/**
 * Which campuses belong to the federal reporting group: "The federal reporting group has 12 campuses, in 8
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
  const start = `**The federal reporting group has ${campuses.length} campuses, ${states.size === 1 ? `all in ${stateName(school.state)}` : `in ${states.size} states`}.** Programs vary by campus.`
  if (states.size === 1) return `${start} ${listed(at(true))}.`
  const other = states.size === 2 ? stateName([...states].find((state) => state !== school.state)!) : 'other states'
  return `${start} ${listed(at(true))} in ${stateName(school.state)}. ${listed(at(false))} in ${other}.`
}

/** Use the observed inclusive count. Small cohorts and ties can change coverage. */
export function acrossLine(major: Major): string {
  if (!major.across || major.inside === undefined) return ''
  const [lowest, low, high, highest] = major.across
  return `Of ${count(major.with_pay)} schools reporting four-year pay, ${count(major.inside)} have a median between **${dollars(low)} and ${dollars(high)}**. The lowest is ${dollars(lowest)} and the highest ${dollars(highest)}.`
}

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

/**
 * "27 more are outside the 48 states.", for the key of the map of the whole US. One line, whichever
 * places they are in: the list says each school's state. Null when every school is in the 48 states.
 */
export function awayLine(programs: readonly { state: string }[]): string | null {
  const away = programs.filter((program) => program.state in AWAY).length
  if (away === 0) return null
  return `${away} more ${away === 1 ? 'is' : 'are'} outside the 48 states.`
}

/** How many of a school's majors pay more than the US median for the major: a figure, or a sentence for none or one. */
export function schoolLine(above: number, counted: number): Stat | string {
  if (counted === 0) return 'No major here has both four-year pay and a US median to compare.'
  if (counted === 1) return `Its one major with both figures has a ${above ? 'higher' : 'lower'} median than the US median for the major, 4 years out.`
  return { value: `${above} of ${counted}`, label: `majors here ${above === 1 ? 'pays' : 'pay'} more than the US median for the major, 4 years out` }
}

export function schoolNote(majors: number, paid: number): string {
  const shown = paid === 0 ? 'None show earnings' : paid === majors ? 'All show earnings' : paid === 1 ? '1 shows earnings' : `${paid} show earnings`
  return `${majors} ${majors === 1 ? 'major' : 'majors'}. ${shown}. This does not show that the school is the reason: students differ in test scores, family money and where they go to work.`
}

/** What "About these figures" says on a school's page. */
export const pageNotes = (majors: number, paid: number): string[] => [
  ...FIGURES,
  NO_AID,
  'Graduates: about how many people the pay 4 years out is for.',
  'US medians match each school’s reported federal field. Counts use full dollars before rounding.',
  schoolNote(majors, paid),
  `Source: ${SCORECARD}. More on the Data page.`,
]

/** The five bands of family income the net price comes in, the lowest first. */
export const INCOMES = ['$30,000 or less', '$30,001 to $48,000', '$48,001 to $75,000', '$75,001 to $110,000', 'Over $110,000'] as const

/** What the card of a school's cost says. */
export interface CostCard {
  /** Up to four figures, each with a short name: tuition, net price and what graduates borrowed. */
  figures: { name: string; value: string }[]
  /** Who the figures are for, in a sentence or two. Behind "Details". */
  who: string
  /** What graduates borrowed, in a sentence. Behind "Details". Null when the source has no figure. */
  debt: string | null
  /** The net price for each band of family income, with its length as a share of the longest. A band the source holds back has no price. Empty when the source has none. */
  bands: { income: string; price: string | null; share: number }[]
  /** What stays behind "Details". */
  notes: string[]
}

/** A school's cost as the card says it. Null when it has no tuition, no net price and no debt figure. */
export function costCard(cost: Cost | null, incomeSelected = false): CostCard | null {
  if (!cost) return null
  const { tuition_in: inState, tuition_out: outOfState, net, full, debt, finish } = cost
  const tuition = inState ?? outOfState
  if (tuition === undefined && net === undefined && debt === undefined) return null
  const figures: CostCard['figures'] = []
  // Both show when they differ. The card never guesses which one a reader pays.
  if (inState !== undefined && outOfState !== undefined && inState !== outOfState) figures.push({ name: 'Tuition, in state', value: dollars(inState) }, { name: 'Tuition, out of state', value: dollars(outOfState) })
  else if (tuition !== undefined) figures.push({ name: 'Tuition', value: dollars(tuition) })
  if (net !== undefined) figures.push({ name: incomeSelected ? 'Net price, all incomes' : 'Net price, after grants', value: dollars(net) })
  if (debt !== undefined) figures.push({ name: 'Borrowed, whole degree', value: dollars(debt) })
  const counted = cost.public ? 'in-state students' : 'students'
  const longest = Math.max(1, ...(cost.bands ?? []).map((price) => price ?? 0))
  return {
    figures,
    who: [tuition !== undefined && 'Tuition and fees before aid.', net !== undefined && `Net price is after grants, for ${counted} with federal aid.`].filter(Boolean).join(' '),
    // The source adds up the loans a student took, with no interest: what was borrowed, not what is owed now.
    debt: debt === undefined ? null : `Graduates who took federal loans borrowed a median of **${dollars(debt)}** over the whole degree.`,
    bands: (cost.bands ?? []).map((price, i) => ({ income: INCOMES[i], price: price === null ? null : dollars(price), share: Math.max(0, price ?? 0) / longest })),
    notes: [
      net !== undefined &&
        `Net price for 2024–25: what a year cost full-time, first-year students with federal aid after grants, with housing, food and books${full === undefined ? '' : ` (${dollars(full)} before grants)`}.${cost.public ? ' At a public college it counts in-state students only.' : ''}`,
      [tuition !== undefined && 'Tuition and fees cover 2025–26, before aid.', finish !== undefined && `${Math.round(finish * 100)}% of full-time, first-time students finish within 6 years.`].filter(Boolean).join(' '),
      debt !== undefined && DEBT_NOTE,
    ].filter((note): note is string => Boolean(note)),
  }
}

/** What debt counts, as the source's documentation defines it. Behind "Details" on a school's card. */
export const DEBT_NOTE =
  'Debt: what a graduate who took federal student loans borrowed at this school, added up over the whole degree. It leaves out private loans, loans parents took, loans from an earlier school and interest. Graduates who did not borrow are not counted.'

/** What the list’s note adds for the last column. */
export const LAST_NOTES: Readonly<Record<Last, string | null>> = {
  in_state: 'Work in state shows where earlier classes worked four years after graduation, in 2019 and 2020. Campuses can share a figure.',
  net: 'Net price: a year after grants, for students with federal aid, in state at public colleges.',
  debt: 'Debt, for the whole degree: median federal loans of this major’s graduates at the school who borrowed.',
  debt_all: 'Debt, for the whole degree: median federal loans of all the school’s graduates who borrowed, whatever their major.',
  tuition_in: 'Tuition and fees for a year, before aid.',
  tuition_out: 'Tuition and fees for a year, before aid.',
}

/**
 * The national benchmark from College Scorecard.
 * The separate Census estimate for workers across all states uses a different population.
 */
export const ALL_US = 'US median'

/** Whom the schools' figures leave out: the point after the first of "About these figures". */
export const NO_AID = 'Graduates who paid without federal aid are not counted. At some schools that is most of them.'

/**
 * Undergraduate aid coverage for 2024–25: the larger of its shares with a Pell
 * grant and with a federal loan, rounded down, since some have both and the source has no
 * share with either. Null without the shares, or when the larger is under 1%.
 */
export function aidLine(aid: Aid | null): string | null {
  // The shares have four decimals: in hundredths of a percent, they are whole.
  const least = aid && Math.floor(Math.round(Math.max(aid.pell, aid.loan) * 10_000) / 100)
  return least ? `In 2024–25, **at least ${least}%** of undergraduates here received a Pell Grant or federal loan. The share of graduates included in earnings is unknown.` : null
}

/** The first point of "About these figures": whom the schools' figures count. */
export const SCHOOL_FIGURES = `**Each school and the ${ALL_US}:** graduates with a bachelor’s degree who had federal aid, 1 or 4 years after they finished, wherever they work now. From College Scorecard.`

/**
 * The points on the line of pay in a state: whom it counts, and that they are other people
 * than the schools' graduates.
 */
export const stateFigures = (state: string): string[] => [
  `**Working in ${state}, and all states:** workers aged 24 to 28 with a bachelor’s as their highest degree, positive earnings and no recent enrollment, from any school, by where their job is. From a Census Bureau survey.`,
  `They count different people. Compare a school with the ${ALL_US}, and ${state} with all states.`,
]

/** What "About these figures" says of reading any pay figure. */
export const FIGURES: readonly string[] = [
  'Pay was measured in 2022 and 2023 and is shown per year in 2024 dollars. A median: half earn more, half earn less.',
  '1 and 4 years out are different classes, so the gap is not a raise.',
  'The graduate total counts each shared program once, even if several campuses appear.',
  '“Withheld” means College Scorecard suppressed earnings for privacy. “No data” means the source has no figure for that year.',
]

/** What it says in place of that over the list of all majors. */
const ALL_FIGURES: readonly string[] = [
  'Above US median: how many of a school’s majors have a higher median pay 4 years out than the US median for the same major.',
  'Counts use full dollars and match each reported federal field. Only majors with both figures count.',
  'This does not show that the school is the reason.',
]

/**
 * Every point of "About these figures" for what is shown: whom each kind of figure counts (the
 * state's only when there is a line of pay in a state), how to read them, what the last column
 * shows, and where it all comes from. Words between ** marks are bold.
 */
export function figureNotes({ all, state, last }: { all: boolean; state: string | null; last: Last }): string[] {
  const census = !all && state !== null
  return [
    ...(all ? ALL_FIGURES : [SCHOOL_FIGURES, NO_AID, ...(census ? stateFigures(state) : []), ...FIGURES]),
    ...(LAST_NOTES[last] ? [LAST_NOTES[last]] : []),
    census ? `Sources: ${SCORECARD}; Census Bureau. More on the Data page.` : `Source: ${SCORECARD}. More on the Data page.`,
  ]
}

/** The chart's title: how many US schools its bars count. */
export const spreadTitle = (counted: number): string => (counted === 1 ? 'Where the one US school is' : `How ${counted.toLocaleString('en-US')} US schools spread`)

/** The name of the mark on the chart of admission rates: the school in the middle. */
export const halfAdmitLine = (rate: number): string => `Half of schools admit under ${Math.round(rate * 100)}%`

/** Miles as the list shows them. */
export const milesText = (miles: number): string => (miles < 0.5 ? '<1' : String(Math.round(miles)))

export const admitsText = (admits: number): string => `admits ${admissionPercent(admits)}%`
