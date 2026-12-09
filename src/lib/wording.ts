// Sentences that change with the figures. A part between ** marks is bold.

import type { AdmissionGroup, Major, Program, WorkPay } from '../data/types'
import { money } from './pay'
import { withPay, type Near } from './programs'

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six']
const ORDER = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth']

/** "13 schools teach it. 12 show earnings." The distance is left out where the slider beside it says it. */
export function countLine(near: readonly Near[], miles: number, sayMiles: boolean): string {
  if (near.length === 0) return `**No school** within ${miles} miles teaches it.`
  const where = sayMiles ? ` within ${miles} miles` : ''
  const paid = withPay(near)
  if (near.length === 1) return `**1 school**${where} teaches it. It ${paid ? 'shows' : 'does not show'} earnings.`
  const shown = paid === near.length ? 'All show' : paid === 0 ? 'None show' : paid === 1 ? '1 shows' : `${paid} show`
  return `**${near.length} schools**${where} teach it. ${shown} earnings.`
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
  who: string
  pay: string
  margin: string
  half: string | null
  prices: string | null
}

/** Pay of young graduates who work in a state. `prices` is the state's price level, with the US at 100. */
export function stateCard(major: Major, work: WorkPay, state: { name: string; prices: number }): StateCard {
  const round = (pay: number): string => money(Math.round(pay / 5000) * 5000)
  const off = Math.round(Math.abs(100 - state.prices))
  return {
    title: `Working in ${state.name}, ages 24 to 28`,
    who: `${work.group ? `All ${work.group} majors. Too few people for this major alone.` : `${major.name} graduates of any school.`} Based on ${work.people} people.`,
    pay: money(work.median),
    margin: `margin of error ±${money(work.margin)}`,
    half: work.half ? `Half earn between about **${round(work.half[0])} and ${round(work.half[1])}**. A quarter earn less, and a quarter earn more.` : null,
    prices:
      off === 0
        ? null
        : `Prices in ${state.name} are about ${off}% ${state.prices < 100 ? 'below' : 'above'} the US average, so this buys what ${money((work.median / state.prices) * 100)} buys at US average prices.`,
  }
}

/** What the admission chart shows, in one sentence. */
export function rateLine(counted: number, groups: readonly AdmissionGroup[]): string {
  if (counted === 0) return 'No college that teaches it shows both earnings and an admission rate.'
  const [first, last] = [groups[0], groups.at(-1)]
  if (!first || !last || first === last) return 'Too few colleges at some admission rates to compare typical pay.'
  const percent = (share: number): string => `${Math.round(share * 100)}%`
  return `Typical pay 4 years out is **${money(first.typical)}** at colleges that admit under ${percent(first.to)} of applicants, and **${money(last.typical)}** at colleges that admit ${percent(last.from)} or more.`
}

export const rateNote = (major: Major): string =>
  `Typical is the median of the colleges’ own medians, 4 years after a bachelor’s degree, in 2024 dollars. ${major.admission.counted.toLocaleString('en-US')} of the ${major.admission.teach.toLocaleString('en-US')} colleges in the 50 states and DC that teach it are counted. The others show no earnings, share one figure between campuses, or have no admission rate.`

/** That a school's figure is for several campuses. Null when it is the school's own, or there is none. */
export const campusLine = ({ campuses, states, year4 }: Program): string | null =>
  campuses > 1 && year4 !== null ? `Covers ${campuses} campuses, ${states} ${states === 1 ? 'state' : 'states'}` : null

/** Miles as the list shows them. */
export const milesText = (miles: number): string => (miles < 0.5 ? '<1' : String(Math.round(miles)))

export const admitsText = (admits: number): string => `admits ${Math.round(admits * 100)}%`
