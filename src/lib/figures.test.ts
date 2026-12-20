// Distances, scales and sentences, checked against the real data files.

import { describe, expect, it } from 'vitest'

import { aidOf, areas, campusesOf, costOf, majorOf, majors, payOf, schools, states, taughtAt, towns, usWork, workIn } from '../data/files'
import type { Place } from '../data/types'
import { MOST_MILES, boundsOf, circle, labelSpot, milesBetween, mostShift, spread } from './geo'
import { RANGES, difference, chartScale, dollars, listScale, money, stepOf } from './pay'
import { atSchool, longerDistance, measured, missingNote, missingPay, programsOf, rated, reportedPay, shortName, withPay, within, type Near } from './programs'
import { areaOf, findTowns, placeAt } from './placeSearch'

import { DEBT_NOTE, FIGURES, LAST_NOTES, NO_AID, SCHOOL_FIGURES, aboutCount, aidLine, acrossLine, against, awayLine, campusLine, campusesLine, costCard, countStats, countedLine, coversLine, figureNotes, milesText, offerLine, noWorkLine, pageNotes, rateNote, rateSummary, schoolLine, schoolNote, pricesLine, stateCard, stateFigures, usFigure } from './wording'

const at = (id: string, place: Place): Near[] => measured(programsOf(payOf(id), schools), place)

describe('source reasons for missing pay', () => {
  it('uses each year separately and avoids inferring privacy from a missing program', () => {
    const accounting = majorOf('accounting')
    expect(missingPay(accounting, '131496', 'year1')).toBe('Withheld for privacy')
    expect(missingNote(accounting, { id: '130493', year1: null, year4: null })).toBe('Earnings unavailable for both years.')
    expect(missingNote(accounting, { id: '240338', year1: 67040, year4: null })).toBe('Four-year earnings withheld for privacy.')
    expect(missingNote(accounting, { id: '240444', year1: 69000, year4: 101000 })).toBe('')
    expect(missingPay(null, '240444', 'year1')).toBe('Not reported')
    const different = { ...accounting, unavailable: { year1: ['130493'], year4: [] } }
    expect(missingNote(different, { id: '130493', year1: null, year4: null })).toBe('One-year earnings unavailable. Four-year earnings withheld for privacy.')
  })
})

const LA_CROSSE: Place = { label: 'La Crosse, WI', lat: 43.825, lon: -91.225 }
const RHINELANDER: Place = { label: 'Rhinelander, WI', lat: 45.64, lon: -89.41 }

describe('distance', () => {
  it('measures known distances', () => {
    expect(milesBetween({ lat: 40.7128, lon: -74.006 }, { lat: 34.0522, lon: -118.2437 })).toBeCloseTo(2445, -1)
    expect(milesBetween(LA_CROSSE, LA_CROSSE)).toBe(0)
  })

  it('draws a circle that far around a point', () => {
    const ring = circle(LA_CROSSE, 100)
    for (const [lon, lat] of ring) expect(milesBetween(LA_CROSSE, { lat, lon })).toBeCloseTo(100, 6)
    const [west, south, east, north] = boundsOf(ring)
    expect(west).toBeLessThan(LA_CROSSE.lon)
    expect(east).toBeGreaterThan(LA_CROSSE.lon)
    expect(north - south).toBeCloseTo(200 / 69.1, 1)
  })

  it('moves no dot farther than 5 miles from its school, and none on a map of the whole US', () => {
    expect(MOST_MILES).toBe(5)
    // 100 miles around La Crosse: about 2.8 px in a mile, so 14 px in place of twice the gap of 19.
    expect(mostShift(19, 2.8)).toBe(14)
    expect(mostShift(19, 20)).toBe(38)
    // The whole US: about 0.18 px in a mile, so under a pixel, and nothing moves.
    expect(mostShift(11, 0.18)).toBeLessThan(1)
    const town: [number, number][] = [[100, 100], [100, 100], [103, 101]]
    expect(spread(town, [100, 100], 11, 0.9)).toEqual(town)
    const near = spread(town, null, 11, 14)
    expect(Math.hypot(near[0][0] - near[1][0], near[0][1] - near[1][1])).toBeGreaterThan(10)
    for (const [i, [x, y]] of near.entries()) expect(Math.hypot(x - town[i][0], y - town[i][1])).toBeLessThanOrEqual(14.001)
  })

  it('moves dots in one spot apart, and not far', () => {
    const points: [number, number][] = [[100, 100], [100, 100], [103, 101], [400, 400]]
    const moved = spread(points, [10, 10], 19)
    expect(Math.hypot(moved[0][0] - moved[1][0], moved[0][1] - moved[1][1])).toBeGreaterThan(18)
    expect(moved[3]).toEqual([400, 400])
    const crowd = Array.from({ length: 200 }, (): [number, number] => [50, 50])
    for (const [x, y] of spread(crowd, [500, 500], 13)) expect(Math.hypot(x - 50, y - 50)).toBeLessThanOrEqual(26.001)
    // Every school that teaches business administration, as a map of the 48 states draws them.
    const many = measured(programsOf(payOf('business-administration'), schools), null).map(({ lon, lat }): [number, number] => [(lon + 125) * 11, (50 - lat) * 14])
    // The best of three runs, so a busy moment on the computer does not fail it. One run took
    // 112 to 149 ms on the MacBook, and 74 to 96 ms after December 10, 2026, when the points
    // went into typed arrays with the same result. A copy of spread that compares every pair took about
    // 1,130 ms there on December 9, 2026, so 500 ms still catches that mistake. The limit was
    // 150 ms until a run took 183 ms on the Dell while six builds started at once.
    let fastest = Infinity
    let apart: [number, number][] = []
    for (let run = 0; run < 3; run++) {
      const started = performance.now()
      apart = spread(many, null, 11)
      fastest = Math.min(fastest, performance.now() - started)
    }
    expect(fastest).toBeLessThan(500)
    let closest = Infinity
    for (let i = 0; i < apart.length; i++) for (let j = 0; j < i; j++) closest = Math.min(closest, Math.hypot(apart[i][0] - apart[j][0], apart[i][1] - apart[j][1]))
    // A crowded city cannot spread farther than its points may move.
    expect(apart.every(([x, y], i) => Math.hypot(x - many[i][0], y - many[i][1]) <= 22.001)).toBe(true)
    expect(closest).toBeGreaterThan(0)
  })
})

it('puts the label of the start where the fewest dots cover it', () => {
  expect(labelSpot([100, 100], 60, [], 8)).toEqual({ x: 0, y: 26 })
  expect(labelSpot([100, 100], 60, [[90, 122]], 8)).toEqual({ x: 0, y: -15 })
  expect(labelSpot([100, 100], 60, [[90, 122], [110, 82]], 8).x).toBeGreaterThan(30)
  // Dots under it, over it and at both sides: it goes to a corner.
  expect(labelSpot([100, 100], 40, [[86, 119], [115, 82], [76, 100], [150, 95]], 4)).toEqual({ x: 25, y: 20 })
})

describe('the schools near a place', () => {
  const near = within(at('accounting', LA_CROSSE), 100)

  it('are the 13 of the mockup, highest pay first', () => {
    expect(near).toHaveLength(13)
    expect(withPay(near)).toBe(12)
    expect(near.slice(0, 3).map((program) => shortName(program.name))).toEqual(['Wartburg College', 'UW-Eau Claire', 'UW-La Crosse'])
    expect(near.at(-1)!.year4).toBeNull()
  })

  it('come with an offer of a longer distance only when few show pay', () => {
    expect(longerDistance(at('accounting', LA_CROSSE), 100)).toBeNull()
    const far = at('business-administration', RHINELANDER)
    const offer = longerDistance(far, 100)!
    expect(withPay(within(far, offer.miles))).toBe(offer.schools)
    expect(offer.schools).toBeGreaterThanOrEqual(5)
    expect(withPay(within(far, offer.miles - 25))).toBeLessThan(5)
  })

  it('offer nothing at the longest distance, or when no school shows pay', () => {
    expect(longerDistance(at('business-administration', RHINELANDER), 300)).toBeNull()
    const none = majors.find((major) => major.with_pay === 0)!
    expect(longerDistance(at(none.id, RHINELANDER), 25)).toBeNull()
  })
})

describe('the admission view', () => {
  it('counts the same colleges as the pipeline, for every major', () => {
    for (const major of majors) expect(rated(at(major.id, LA_CROSSE), states), major.id).toHaveLength(major.admission.counted)
  })

  it('has the typical pay the pipeline worked out', () => {
    const { groups } = majorOf('accounting').admission
    const colleges = rated(at('accounting', LA_CROSSE), states)
    for (const group of groups) {
      const pay = colleges.filter((c) => c.admits >= group.from && (c.admits < group.to || group.to === 1)).map((c) => c.year4).toSorted((a, b) => a - b)
      expect(pay).toHaveLength(group.colleges)
      const middle = (pay[Math.floor((pay.length - 1) / 2)] + pay[Math.ceil((pay.length - 1) / 2)]) / 2
      expect(Math.abs(middle - group.typical)).toBeLessThanOrEqual(1)
    }
  })

  it('says what it shows, with four groups, two, or none', () => {
    const { admission } = majorOf('accounting')
    expect(rateSummary(admission.counted, admission.groups)).toEqual({
      stats: [
        { value: '$109,000', label: 'typical pay where under 30% get in' },
        { value: '$73,000', label: 'where 75% or more get in' },
        { value: '532', label: 'colleges counted' },
      ],
    })
    const two = majors.find((major) => major.admission.groups.length === 2)!
    const said = rateSummary(two.admission.counted, two.admission.groups)
    expect('stats' in said && said.stats.map((stat) => stat.label).slice(0, 2)).toEqual(['typical pay where under 50% get in', 'where 50% or more get in'])
    expect(rateSummary(12, [])).toEqual({ line: expect.stringMatching(/^Too few/) })
    expect(rateSummary(0, [])).toEqual({ line: 'No college with data for it shows both earnings and an admission rate.' })
    expect(rateNote(majorOf('accounting'))).toMatch(/ of the 908 colleges in the 50 states and DC with data for it are counted\./)
  })
})

describe('pay', () => {
  it('has four ranges that do not change with the major', () => {
    expect(RANGES.map(({ name }) => name)).toEqual(['$90k or more', '$70k to $90k', '$50k to $70k', 'Under $50k'])
    expect([120_000, 90_000, 89_000, 70_000, 69_000, 50_000, 49_000, 9_000].map(stepOf)).toEqual([1, 1, 2, 2, 3, 3, 4, 4])
  })

  it('colors a figure by what is shown, not by what was rounded away', () => {
    expect(money(69_600)).toBe('$70,000')
    expect(stepOf(69_600)).toBe(2)
    expect(stepOf(69_400)).toBe(3)
  })

  it('includes every reported cohort in list counts and scales, and only year four in the admission scale', () => {
    for (const major of majors) {
      const rows = payOf(major.id)
      const programs = measured(programsOf(rows, schools), null)
      const any = rows.filter(({ year1, year4 }) => year1 !== null || year4 !== null)
      expect(withPay(programs), major.id).toBe(any.length)
      const four = rows.flatMap((row) => row.year4 ?? [])
      expect(four.length, major.id).toBe(major.with_pay)
      const bothYears = programs.flatMap(reportedPay)
      expect(bothYears.length, major.id).toBe(four.length + rows.filter((row) => row.year1 !== null).length)
      for (const [pays, scaleOf] of [[bothYears, listScale], [four, chartScale]] as const) {
        if (pays.length === 0) continue
        const scale = scaleOf(pays)
        expect(scale.low, major.id).toBeLessThanOrEqual(Math.min(...pays) / 1000)
        expect(scale.high, major.id).toBeGreaterThanOrEqual(Math.max(...pays) / 1000)
        expect(scale.ticks.length, major.id).toBeGreaterThanOrEqual(1)
        expect(scale.ticks.every((tick) => tick >= scale.low && tick <= scale.high), major.id).toBe(true)
      }
    }
  })
})

describe('sentences', () => {
  const near = within(at('accounting', LA_CROSSE), 100)
  const cs = within(at('computer-science', LA_CROSSE), 100)

  it('counts shared programs once, even when only one branch is in the search', () => {
    const rows = at('accounting', LA_CROSSE)
    const madison = rows.find((row) => row.id === '240392')!
    const kenosha = rows.find((row) => row.id === '459842')!
    expect(countStats([madison, kenosha]).map((stat) => stat.value)).toEqual(['2', '2', 'About 20'])
    expect(countStats([kenosha])[2].value).toBe('About 20')
    expect(countStats([madison, { ...kenosha, code: 'another' }])[2].value).toBe('About 40')
    expect(countStats([madison, { ...kenosha, opeid6: '000001' }])[2].value).toBe('About 40')
  })

  it('count the schools', () => {
    const said = (schools: readonly Near[]) => countStats(schools).map((stat) => `${stat.value} ${stat.label}`)
    expect(said(near)).toEqual(['13 schools teach it', '12 show pay', 'About 550 graduates with federal aid'])
    expect(said(near.slice(0, 12))).toEqual(['12 schools teach it', '12 show pay', 'About 550 graduates with federal aid'])
    expect(said(near.slice(0, 1))).toEqual(['1 school teaches it', '1 shows pay', 'About 30 graduates with federal aid'])
    expect(said(near.slice(-2))).toEqual(['2 schools teach it', '1 shows pay', 'About 16 graduates with federal aid'])
    // No graduates to count when no school shows pay.
    expect(said(near.slice(-1))).toEqual(['1 school teaches it', '0 show pay'])
    expect(said([])).toEqual(['0 schools teach it', '0 show pay'])
    expect(offerLine({ miles: 125, schools: 1 })).toBe('Within 125 miles, 1 school shows earnings.')
  })

  it('name the federal names of a combined major only', () => {
    expect(coversLine(majorOf('computer-science'), cs)).toBe(
      'Covers two federal names: **Computer Science**, and **Computer and Information Sciences, General**. 5 of the 6 schools with earnings here use the second.',
    )
    expect(coversLine(majorOf('computer-science'), [])).toMatch(/General\*\*\.$/)
    expect(majors.filter((major) => coversLine(major, []) !== null)).toHaveLength(12)
  })

  it('describe pay in the state beside the same people in the US', () => {
    const [accounting, work] = [majorOf('accounting'), workIn('WI').accounting]
    expect(stateCard(accounting, work, usFigure(accounting, work, usWork), states.WI)).toEqual({
      title: 'Working in Wisconsin',
      who: ['Accounting graduates', 'from any school,', 'ages 24 to 28'],
      pay: '$64,000',
      us: '$67,000',
      compared: 'No clear difference',
      ranges: 'Wisconsin: median likely between $60,000 and $68,000, from 89 people. All states: between $65,000 and $68,000, from 4,881 people.',
      half: 'Half earn between about **$50,000 and $75,000**. A quarter earn less, and a quarter earn more.',
      prices: 'Prices in Wisconsin are about 6% below the US average, so this buys what $68,000 buys at US average prices.',
    })
    const [business, ny] = [majorOf('business-administration'), workIn('NY')['business-administration']]
    expect(stateCard(business, ny, usFigure(business, ny, usWork), states.NY).compared).toBe('About 14% higher')
  })

  it('compare a group of majors with the same group in the US', () => {
    const [anthropology, work] = [majorOf('anthropology'), workIn('WI').anthropology]
    expect(work.group).toBe('social science')
    expect(usFigure(anthropology, work, usWork)).toBe(usWork.groups['social science'])
    const card = stateCard(anthropology, work, usFigure(anthropology, work, usWork), states.WI)
    expect([card.who, card.compared]).toEqual([['All social science majors', 'from any school,', 'ages 24 to 28'], 'About 16% lower'])
    expect(card.us).toBe('$58,000')
  })

  it('leave the US out of the card when it has no figure for the same people', () => {
    const [microbiology, work] = [majorOf('microbiology'), workIn('CA').microbiology]
    expect(usFigure(microbiology, work, usWork)).toBeNull()
    const card = stateCard(microbiology, work, null, states.CA)
    expect([card.us, card.who.join(' '), card.compared]).toEqual([null, 'Microbiology graduates from any school, ages 24 to 28', null])
    expect(card.ranges).toBe('California: median likely between $62,000 and $83,000, from 49 people.')
  })

  it('call a difference clear only when it is larger than the margin of the paired difference', () => {
    const figure = (median: number, margin: number) => ({ people: 100, median, margin, differenceMargin: 5000 })
    expect(against(figure(60_000, 3_000), figure(50_000, 4_000))).toBe('About 20% higher')
    expect(against(figure(40_000, 3_000), figure(50_000, 4_000))).toBe('About 20% lower')
    expect(against(figure(54_000, 3_000), figure(50_000, 4_000))).toBe('No clear difference')
    // Larger than the margins, and still under half a percent.
    expect(against(figure(50_200, 50), figure(50_000, 50))).toBe('No clear difference')
  })

  it('add the price level of the place\'s metro area to the state\'s', () => {
    const [accounting, work] = [majorOf('accounting'), workIn('WI').accounting]
    const laCrosse = areaOf({ label: 'La Crosse, WI', lat: 43.825, lon: -91.225, area: 29100 }, areas)
    expect(laCrosse).toEqual({ name: 'La Crosse', states: ['WI', 'MN'], prices: 91.769 })
    expect(stateCard(accounting, work, null, states.WI, laCrosse).prices).toBe(
      'Prices in Wisconsin are about 6% below the US average, so this buys what $68,000 buys at US average prices. In the La Crosse area prices are about 8% below.',
    )
    // The state's figure is turned into what it buys with the state's prices alone.
    expect(stateCard(accounting, work, null, states.WI, null).prices).toBe('Prices in Wisconsin are about 6% below the US average, so this buys what $68,000 buys at US average prices.')
    const state = { name: 'Wisconsin', prices: 94 }
    expect(pricesLine(60_000, state, { name: 'Madison', prices: 100.4 })).toMatch(/US average prices\. In the Madison area prices are about the US average\.$/)
    expect(pricesLine(60_000, state, { name: 'Chicago', prices: 104 })).toMatch(/In the Chicago area prices are about 4% above\.$/)
    // A state at the US average has no sentence of its own.
    expect(pricesLine(60_000, { name: 'Ohio', prices: 100.2 }, null)).toBeNull()
    expect(pricesLine(60_000, { name: 'Ohio', prices: 100.2 }, { name: 'Columbus', prices: 97 })).toBe('In the Columbus area prices are about 3% below the US average.')
  })

  it('know the metro area of a town, and take one from a link only in the town\'s own state', () => {
    const town = (name: string, state: string) => findTowns(towns, schools.values(), states, `${name}, ${state}`)[0]
    expect(town('La Crosse', 'WI')).toEqual({ label: 'La Crosse, WI', lat: 43.825, lon: -91.225, area: 29100 })
    expect(areaOf(town('La Crescent', 'MN'), areas)?.name).toBe('La Crosse')
    expect(areaOf(town('New York', 'NY'), areas)).toMatchObject({ name: 'New York', prices: 112.563 })
    // Rhinelander is in no metro area.
    expect(town('Rhinelander', 'WI')).toEqual({ label: 'Rhinelander, WI', lat: 45.634, lon: -89.43 })
    expect(areaOf(town('Rhinelander', 'WI'), areas)).toBeNull()
    // A spot takes the area of the nearest town.
    expect(placeAt(towns, { lat: 43.8, lon: -91.2 })).toMatchObject({ lat: 43.8, lon: -91.2, area: 29100 })
    // A link that names New York's area for a town in Wisconsin, or an area that does not exist.
    expect(areaOf({ label: 'La Crosse, WI', lat: 43.825, lon: -91.225, area: 35620 }, areas)).toBeNull()
    expect(areaOf({ label: 'La Crosse, WI', lat: 43.825, lon: -91.225, area: 12345 }, areas)).toBeNull()
    expect(Object.keys(areas.areas)).toHaveLength(387)
    expect(areas.price_year).toBe(2024)
  })

  it('say why there is no card of pay in the state', () => {
    expect(noWorkLine(majorOf('history'), 'Wisconsin', true, 'WI')).toBe('Too few history / United States history graduates in the Census sample to show pay in Wisconsin.')
    expect(noWorkLine(majorOf('accounting'), 'Puerto Rico', false, 'PR')).toBe('No pay for working in Puerto Rico yet.')
    expect(workIn('WI').history).toBeUndefined()
  })

  it('have a file of pay for every state, and only for majors that exist', () => {
    const ids = new Set(majors.map((major) => major.id))
    for (const state of Object.keys(states)) expect(Object.keys(workIn(state)).every((id) => ids.has(id))).toBe(true)
    expect(Object.keys(states)).toHaveLength(51)
    expect(workIn('CA')['computer-science'].median).toBe(104947)
    expect(stateCard(majorOf('computer-science'), workIn('CA')['computer-science'], null, states.CA).ranges).toBe('California: median likely between $102,000 and $108,000, from 1,666 people.')
    expect(Object.keys(workIn('AK'))).toHaveLength(0)
  })

  it('say that a figure is for several campuses, where there is one', () => {
    const shared = at('nursing', LA_CROSSE).find((program) => program.campuses > 1 && program.states > 1 && program.year4 !== null)!
    expect(campusLine(shared)).toBe(`Reporting group · ${shared.campuses} campuses, ${shared.states} states`)
    expect(campusLine({ ...shared, states: 1 })).toMatch(/, 1 state$/)
    expect(campusLine({ ...shared, year4: null, year1: null })).toBeNull()
    expect(campusLine({ ...shared, campuses: 1 })).toBeNull()
  })

  it('say about how many graduates a figure is for', () => {
    // The source adds noise to its counts, so none is said to the last person.
    expect([1, 16, 99, 145, 994, 1049, 9665].map(aboutCount)).toEqual([
      'about 1 graduate',
      'about 16 graduates',
      'about 99 graduates',
      'about 150 graduates',
      'about 990 graduates',
      'about 1,000 graduates',
      'about 9,700 graduates',
    ])
    expect(countedLine(near[0])).toBe(`Four-year pay is for ${aboutCount(near[0].counted!)} with federal aid`)
    expect(countedLine(near.at(-1)!)).toBeNull()
    // Every figure 4 years out has a count behind it, in a major's file and in a school's.
    expect(near.every((program) => (program.year4 === null) === (program.counted === null))).toBe(true)
    expect(taughtAt('240453').find((line) => line.major === 'accounting')?.counted).toBe(145)
  })

  it('name the campuses a school shares its figures with', () => {
    const name = (code: string): string => states[code]?.name ?? code
    const line = (id: string): string | null => campusesLine(schools.get(id)!, campusesOf(id), name)
    // UW-Madison's figures are its own.
    expect(line('240444')).toBeNull()
    expect(line('240453')).toBe('**The federal reporting group has 2 campuses, all in Wisconsin.** Programs vary by campus. UW-Milwaukee (this one) and UW-Milwaukee Flex.')
    // Herzing University-Madison: what follows the hyphen tells its campuses apart.
    expect(line('240392')).toBe(
      '**The federal reporting group has 12 campuses, in 8 states.** Programs vary by campus. Madison (this one), Brookfield and Kenosha in Wisconsin. Akron, Atlanta, Birmingham, Clarksville, Minneapolis, Nashville, New Orleans, Orlando and Tampa in other states.',
    )
    // The main campus keeps its name, a closed one is marked, and one other state is named.
    expect(line('102368')).toBe(
      '**The federal reporting group has 6 campuses, in 2 states.** Programs vary by campus. Troy University (this one), Dothan Campus, Montgomery Campus, Online and Phenix City Campus (closed) in Alabama. Support Sites in Georgia.',
    )
    // Every school that shares figures gets a sentence that names it once.
    for (const school of schools.values()) {
      const said = line(school.id)
      expect(said === null, school.name).toBe(school.campuses < 2)
      if (said) expect(said.split('(this one)'), school.name).toHaveLength(2)
    }
  })

  it('say how far apart schools are, and where the map does not reach', () => {
    expect(acrossLine(majorOf('accounting'))).toBe('Of 666 schools reporting four-year pay, 534 have a median between **$58,430 and $96,109**. The lowest is $20,245 and the highest $141,931.')
    const all = measured(programsOf(payOf('accounting'), schools), null).filter((program) => program.year4 !== null)
    expect(all.every((program) => program.miles === null)).toBe(true)
    expect(awayLine(all)).toBe('27 more are outside the 48 states.')
    expect(awayLine([{ state: 'GU' }])).toBe('1 more is outside the 48 states.')
    // Washington, DC is on the map of the 48 states.
    expect(awayLine([{ state: 'DC' }])).toBeNull()
    expect(awayLine([{ state: 'WI' }])).toBeNull()
  })

  it('compare a school with the US', () => {
    expect(schoolLine(51, 70)).toEqual({ value: '51 of 70', label: 'majors here pay more than the US median for the major, 4 years out' })
    expect(schoolLine(1, 3)).toEqual({ value: '1 of 3', label: 'majors here pays more than the US median for the major, 4 years out' })
    expect(schoolLine(0, 1)).toMatch(/^Its one major with both figures has a lower median/)
    expect(schoolNote(97, 70)).toMatch(/^97 majors\. 70 show earnings\. This does not show/)
    expect(schoolNote(1, 1)).toMatch(/^1 major\. All show earnings\./)
  })

  it('say what a year costs at a public school, with both tuitions and who the net price is for', () => {
    const card = costCard(costOf('240444'))!
    expect(card.figures).toEqual([
      { name: 'Tuition, in state', value: '$12,166' },
      { name: 'Tuition, out of state', value: '$44,191' },
      { name: 'Net price, after grants', value: '$16,600' },
      { name: 'Borrowed, whole degree', value: '$18,375' },
    ])
    expect(card.who).toBe('Tuition and fees before aid. Net price is after grants, for in-state students with federal aid.')
    // Debt is for the whole degree, in a card of what one year costs, and it is what was borrowed: the source counts no interest.
    expect(card.debt).toBe('Graduates who took federal loans borrowed a median of **$18,375** over the whole degree.')
    expect(card.notes[2]).toBe(DEBT_NOTE)
    expect(DEBT_NOTE).toMatch(/^Debt: what a graduate who took federal student loans borrowed at this school, added up over the whole degree\. It leaves out private loans, loans parents took, loans from an earlier school and interest\./)
    expect(card.bands.map((band) => band.price)).toEqual(['$3,424', '$3,837', '$6,026', '$15,839', '$28,208'])
    expect(card.bands.map((band) => Math.round(band.share * 100))).toEqual([12, 14, 21, 56, 100])
    expect(card.bands[0].income).toBe('$30,000 or less')
    expect(card.notes[0]).toBe(
      'Net price for 2024–25: what a year cost full-time, first-year students with federal aid after grants, with housing, food and books ($29,943 before grants). At a public college it counts in-state students only.',
    )
    expect(card.notes[1]).toBe('Tuition and fees cover 2025–26, before aid. 90% of full-time, first-time students finish within 6 years.')
  })

  it('say which figures are for one year and which for the whole degree', () => {
    expect(FIGURES[0]).toBe('Pay was measured in 2022 and 2023 and is shown per year in 2024 dollars. A median: half earn more, half earn less.')
    expect([LAST_NOTES.net, LAST_NOTES.tuition_in, LAST_NOTES.tuition_out].every((note) => note!.includes('a year'))).toBe(true)
    expect([LAST_NOTES.debt, LAST_NOTES.debt_all].every((note) => note!.startsWith('Debt, for the whole degree: '))).toBe(true)
    expect(LAST_NOTES.in_state).toContain('2019 and 2020')
  })

  it('say one tuition where a school charges everyone the same, and never that a net price is in state at a private one', () => {
    const card = costCard(costOf('239105'))!
    expect(card.figures.map((figure) => figure.name)).toEqual(['Tuition', 'Net price, after grants', 'Borrowed, whole degree'])
    expect(card.figures[0].value).toBe('$53,270')
    expect(card.who).toBe('Tuition and fees before aid. Net price is after grants, for students with federal aid.')
    expect(card.notes.join(' ')).not.toContain('in-state')
  })

  it('leave out of the cost card what the source does not have', () => {
    expect(costCard(null)).toBeNull()
    expect(costCard({ finish: 0.5, public: false })).toBeNull()
    // A service academy charges nothing, and that is a figure.
    expect(costCard(costOf('128328'))!.figures).toEqual([{ name: 'Tuition', value: '$0' }])
    const debtOnly = costCard({ debt: 21449, public: true })!
    expect([debtOnly.figures, debtOnly.who, debtOnly.bands]).toEqual([[{ name: 'Borrowed, whole degree', value: '$21,449' }], '', []])
    expect(debtOnly.debt).toContain('**$21,449**')
    const held = costCard({ net: 9000, bands: [4000, null, 8000, 12000, 16000], public: false })!
    expect(held.bands[1]).toEqual({ income: '$30,001 to $48,000', price: null, share: 0 })
    expect(held.debt).toBeNull()
  })

  it('show net price and debt to the dollar, and never show a price under $0', () => {
    expect([dollars(12166), dollars(16649), dollars(16650), dollars(-420)]).toEqual(['$12,166', '$16,649', '$16,650', '$0'])
    expect(Object.values(LAST_NOTES).filter(Boolean)).toHaveLength(6)
    expect(LAST_NOTES.debt).not.toBe(LAST_NOTES.debt_all)
  })

  it('list the notes on the figures, with the state and the last column only when they apply', () => {
    const notes = figureNotes({ all: false, state: 'Wisconsin', last: 'in_state' })
    expect(notes).toEqual([SCHOOL_FIGURES, NO_AID, ...stateFigures('Wisconsin'), ...FIGURES, LAST_NOTES.in_state, 'Sources: College Scorecard, October 2026; Census Bureau. More on the Data page.'])
    expect(notes[2]).toMatch(/^\*\*Working in Wisconsin, and all states:\*\* workers aged 24 to 28 .* from any school, by where their job is\./)
    expect(notes[3]).toBe('They count different people. Compare a school with the US median, and Wisconsin with all states.')
    // Without a line of pay in a state, nothing names the Census figures.
    const alone = figureNotes({ all: false, state: null, last: 'debt' })
    expect(alone).toEqual([SCHOOL_FIGURES, NO_AID, ...FIGURES, LAST_NOTES.debt, 'Source: College Scorecard, October 2026. More on the Data page.'])
    expect(alone.join(' ')).not.toMatch(/Census|all states/)
    expect(figureNotes({ all: true, state: null, last: 'net' })[0]).toMatch(/^Above US median: /)
  })

  it('say how many of a school’s students the pay could count: at least the larger share, rounded down', () => {
    expect(aidLine(aidOf('240329'))).toBe('In 2024–25, **at least 41%** of undergraduates here received a Pell Grant or federal loan. The share of graduates included in earnings is unknown.')
    // 0.29 is 28.999… percent in floating point; it is still 29.
    expect(aidLine({ pell: 0.29, loan: 0.1 })).toMatch(/at least 29%/)
    expect([aidLine(null), aidLine({ pell: 0, loan: 0.004 })]).toEqual([null, null])
  })

  it('say that graduates without federal aid are not counted, in the list and on a school’s page', () => {
    expect(figureNotes({ all: false, state: null, last: 'in_state' })[1]).toBe(NO_AID)
    expect(pageNotes(30, 20).slice(0, FIGURES.length + 1)).toEqual([...FIGURES, NO_AID])
  })

  it('show short distances', () => expect([0.2, 0.6, 69.7].map(milesText)).toEqual(['<1', '1', '70']))
})

describe('field comparisons', () => {
  it('matches the selected school and degree even if the search combines fields', () => {
    const cs = majorOf('computer-science')
    expect(cs.us.year4).toBeNull()
    const kentucky = atSchool(cs, '157085')
    expect(kentucky.codes[0][0]).toBe('1101')
    expect(kentucky.us).toEqual({ year1: 70762, year4: 92374 })
    expect(difference(99535, kentucky.us.year4!)).toBe('+$8,000')
    expect(difference(76272, 76194)).toBe('Same to nearest $1,000')
    expect(difference(76194, 76194)).toBe('Same')
  })

  it('uses the paired margin and distinguishes unmapped fields from uncertainty', () => {
    const key = 'business-administration'
    expect(against(workIn('WI')[key], usWork.majors[key])).toBe('No clear difference')
    expect(noWorkLine(majorOf('real-estate'), 'Wisconsin', true, 'WI')).toContain('hasn’t matched')
    expect(noWorkLine(majorOf('graphic-and-applied-design'), 'Virginia', true, 'VA')).toContain('too uncertain')
    expect(acrossLine(majorOf('atmospheric-sciences-and-meteorology-4004'))).toContain('Of 15 schools reporting four-year pay, 14')
  })
})
