// Headless smoke test: serves dist/ with `vite preview`, drives the installed Chrome
// through the main flows and saves screenshots in scripts/out/.
//
//   npm run build && npm run smoke
//
// Needs Google Chrome installed (playwright-core drives it; no browser download).

import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { chromium } from 'playwright-core'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT = path.join(ROOT, 'scripts', 'out')
const PORT = 4184
const ORIGIN = `http://localhost:${PORT}`
/** The only other site the app may call: the base map's tiles and fonts. */
const BASEMAP_HOST = 'tiles.openfreemap.org'
/** Most checks start near La Crosse. The page itself opens on the whole US. */
const LA_CROSSE = '#major=accounting&from=La+Crosse%2C+WI&at=43.825,-91.225&miles=100'

let failures = 0
function check(condition, message) {
  if (condition) console.log(`  ok    ${message}`)
  else {
    failures++
    console.error(`  FAIL  ${message}`)
  }
}

async function startPreview() {
  if (!existsSync(path.join(ROOT, 'dist', 'index.html'))) throw new Error('dist/ is missing: run `npm run build` first')
  const server = spawn(process.execPath, [path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'), 'preview'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] })
  let log = ''
  server.stdout.on('data', (chunk) => (log += chunk))
  server.stderr.on('data', (chunk) => (log += chunk))
  for (let attempt = 0; attempt < 100; attempt++) {
    if (server.exitCode !== null) throw new Error(`vite preview exited early:\n${log}`)
    try {
      if ((await fetch(`${ORIGIN}/`)).ok) return server
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  server.kill()
  throw new Error(`vite preview did not answer on ${ORIGIN}:\n${log}`)
}

function watch(page, problems) {
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (/^https?:$/.test(url.protocol) && url.origin !== ORIGIN && url.host !== BASEMAP_HOST) problems.push(`unexpected site called: ${url.host}`)
  })
  page.on('pageerror', (error) => problems.push(`page error: ${error.message}`))
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type()) && !/openfreemap|net::ERR|GPU stall/i.test(message.text())) problems.push(`console: ${message.text()}`)
  })
  page.on('response', (response) => {
    if (response.url().startsWith(ORIGIN) && response.status() >= 400) problems.push(`${response.status()}: ${response.url()}`)
  })
}

const count = (page) => page.locator('[data-testid="count"]').innerText()
const rows = (page) => page.locator('button.row').count()
const shot = (page, name) => page.screenshot({ path: path.join(OUT, `${name}.png`) })

/** Wait until the map has drawn its tiles and stopped moving. */
async function settled(page) {
  await page
    .waitForFunction(() => {
      const map = document.querySelector('.map')?.__map
      return map && map.loaded() && map.areTilesLoaded() && !map.isMoving()
    }, null, { timeout: 20_000 })
    .catch(() => console.warn('  note  the base map did not finish loading'))
  await page.waitForTimeout(400)
}

/** Whether something sticks out of the window or of the box it is in. */
const overflows = (page) =>
  page.evaluate(() => {
    const body = document.querySelector('.panel__body')
    return document.documentElement.scrollWidth > innerWidth || body.scrollWidth > body.clientWidth
  })

async function choose(page, label, typed) {
  const field = page.getByRole('combobox', { name: label })
  await field.click()
  await field.pressSequentially(typed, { delay: 15 })
  await page.getByRole('option').first().waitFor()
}

async function desktop(browser, colorScheme) {
  console.log(`desktop, ${colorScheme}`)
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, colorScheme })
  const problems = []
  watch(page, problems)
  await page.goto(`${ORIGIN}/${LA_CROSSE}`)
  await page.locator('button.row').first().waitFor()
  check((await count(page)) === '13 schools have data for it. 12 show earnings.', 'a link opens on accounting near La Crosse, 13 schools')
  check((await rows(page)) === 13 && (await page.locator('.school').count()) === 13, 'the list and the map have the same 13 schools')
  const card = page.locator('.here')
  check((await card.innerText()).replace(/\s+/g, ' ').includes('Wisconsin $64,000 All US $67,000 Accounting graduates. No clear difference from the US.'), 'the Wisconsin card shows $64,000 beside the US figure for the same people')
  const closed = (await card.boundingBox()).height
  check(closed < 100 && !(await card.innerText()).includes('likely between'), `the card is short until it is opened: ${Math.round(closed)} px`)
  await card.getByRole('button', { name: 'Details' }).click()
  check((await card.innerText()).includes('Wisconsin: median likely between $60,000 and $68,000, from 89 people. All US: between $65,000 and $68,000, from 4,881 people.') && (await card.innerText()).includes('Prices in Wisconsin'), 'Details shows the ranges, the people and the prices')
  check(!(await card.innerText()).includes(' area prices'), 'a link without a metro area shows the state prices alone')
  await card.getByRole('button', { name: 'Hide details' }).click()
  check((await card.boundingBox()).height === closed, 'and closes again')
  check((await page.locator('.mark-name').allTextContents()).join(' | ') === 'WI $64,000 | All schools $76,000', 'the scale names the state and all schools')
  check((await page.locator('.covers').count()) === 0, 'a major with one federal name has no note')
  await settled(page)
  const ring = await page.locator('.ring').boundingBox()
  check(ring.x > 636 && ring.x + ring.width < 1280 && ring.y > 0 && ring.y + ring.height < 800, 'the circle is in the part of the map the panel leaves free')

  await page.locator('.school[data-school="240268"]').click()
  check((await page.locator('button.row.is-on b').innerText()) === 'UW-Eau Claire', 'pressing a dot marks its row')
  check((await page.locator('.tip').innerText()) === 'UW-Eau Claire · $83,000 · admits 82%', 'and says its pay and admission rate')
  await page.mouse.move(1270, 790)
  await shot(page, `list-${colorScheme}`)

  // ---- order, hiding and the key
  const miles = () => page.locator('button.row .num:nth-child(2)').allInnerTexts()
  const spots = () => page.locator('.school').evaluateAll((dots) => dots.map((dot) => `${dot.dataset.school} ${dot.getAttribute('transform')}`).toSorted().join())
  const spotsBefore = await spots()
  check((await page.locator('.paykey--map').innerText()).replace(/\s+/g, ' ') === 'Median pay 4 years after graduating Under $50k $50k to $70k $70k to $90k $90k or more No pay figure', 'the key over the map names the four ranges')
  await page.getByRole('button', { name: 'Miles', exact: true }).click()
  const numbers = (await miles()).slice(0, 12).map(Number)
  check(numbers.every((n, i) => i === 0 || n >= (numbers[i - 1] || 0)), `pressing Miles puts the nearest first: ${numbers.join(', ')}`)
  check((await page.locator('button.row').last().innerText()).includes('Not shown'), 'and the school without pay stays last')
  check((await spots()) === spotsBefore, 'the dots stay where they are')
  await page.getByRole('button', { name: /^Miles/ }).click()
  check((await miles())[0] === String(Math.max(...numbers)), 'pressing it again turns the order around')
  for (const by of ['School', 'Median 1 year out', 'Work in state', 'Median 4 years out', 'Miles']) {
    const before = await page.locator('.row--head').evaluate((head) => head.offsetHeight)
    await page.getByRole('button', { name: by, exact: true }).click()
    const after = await page.locator('.row--head').evaluate((head) => head.offsetHeight)
    check(before === after && page.url().includes('sort=') !== (by === 'Median 4 years out'), `sorting by ${by} keeps the height of the header`)
    const gap = await page.locator('.head__end').evaluateAll((ends) => {
      const names = ends.map((end) => end.parentElement.getBoundingClientRect())
      return Math.min(...names.slice(1).map((name, i) => name.left - names[i].right))
    })
    check(gap >= 6, `and the names of the columns do not touch: ${gap.toFixed(0)} pixels`)
  }
  await page.getByRole('button', { name: /^Miles/ }).click()
  await page.getByRole('checkbox', { name: 'Hide schools without pay' }).check()
  check((await rows(page)) === 12 && (await page.locator('.school').count()) === 12 && !(await page.locator('.paykey--map').innerText()).includes('No pay'), 'the check box hides the school without pay in the list, on the map and in the key')
  check((await count(page)) === '13 schools have data for it. 12 show earnings.', 'the count still says how many teach it')
  await page.mouse.move(1270, 790)
  await shot(page, `sorted-${colorScheme}`)
  await page.reload()
  await page.locator('button.row').first().waitFor()
  check((await rows(page)) === 12 && (await miles())[0] === String(Math.max(...numbers)), 'the address keeps the order and the check box')
  await page.getByRole('checkbox', { name: 'Hide schools without pay' }).uncheck()
  await page.getByRole('button', { name: 'Median 4 years out', exact: true }).click()
  await settled(page)

  // ---- start from a spot
  await page.mouse.click(820, 520, { button: 'right' })
  await page.getByText('Nearest town:').waitFor()
  await shot(page, `spot-${colorScheme}`)
  await page.keyboard.press('Escape')
  check((await page.locator('.startmenu').count()) === 0 && page.url().includes('La+Crosse'), 'Escape closes the menu and changes nothing')
  await page.mouse.click(820, 520, { button: 'right' })
  const town = (await page.locator('.startmenu small').innerText()).replace('Nearest town: ', '')
  const wanted = await page.evaluate(() => document.querySelector('.map').__map.unproject([820, 520]).toArray())
  await page.locator('.startmenu button').click()
  const [lat, lon] = new URLSearchParams(new URL(page.url()).hash.slice(1)).get('at').split(',').map(Number)
  check((await page.getByRole('combobox', { name: 'Live or work near' }).inputValue()) === town && Math.abs(lon - wanted[0]) < 0.001 && Math.abs(lat - wanted[1]) < 0.001, `a right-click starts from the spot itself, named ${town}`)
  await settled(page)
  await shot(page, `spot-after-${colorScheme}`)
  await page.goto(`${ORIGIN}/?again#major=accounting&from=La+Crosse%2C+WI&at=43.825,-91.225&miles=100`)
  await page.locator('button.row').first().waitFor()

  await page.getByRole('button', { name: 'By admission rate' }).click()
  check((await page.locator('.say').innerText()).includes('$109,000'), 'the admission view opens')
  await page.locator('.scatter svg').waitFor()
  check((await page.locator('.scatter .far, .scatter .dot').count()) === 532, 'with every counted college')
  await shot(page, `rate-${colorScheme}`)
  const chart = await page.locator('.scatter').boundingBox()
  await page.mouse.move(chart.x + 46 + 60, chart.y + 60)
  for (let x = 40; x < 250 && (await page.locator('.tip--chart').count()) === 0; x += 12) await page.mouse.move(chart.x + x, chart.y + 120)
  check((await page.locator('.tip--chart').innerText()).includes('admits'), 'pointing at a college far away names it')
  await page.mouse.move(1270, 790)
  await page.getByRole('button', { name: /^Near/ }).click()

  await choose(page, 'Major', 'information sci')
  check((await page.getByRole('option').count()) === 3, 'three majors match a federal name')
  await shot(page, `search-${colorScheme}`)
  await page.keyboard.press('Enter')
  await page.locator('.covers').waitFor()
  check((await page.locator('.covers').innerText()).startsWith('Covers two federal names: Computer Science, and'), 'a combined major says what it covers')
  const major = page.getByRole('combobox', { name: 'Major' })
  await major.click()
  const again = await page.getByRole('option').count()
  check(again < 5 && (await page.getByRole('option').first().innerText()).startsWith('Computer science'), 'the field opened again lists what it says, not every major')
  await shot(page, `search-again-${colorScheme}`)
  await page.keyboard.press('Backspace')
  check((await page.getByRole('option').count()) === 60, 'and every major when it is cleared')
  await page.keyboard.press('Escape')
  await page.locator('button.row', { hasText: 'UW-La Crosse' }).click()
  check((await page.locator('.tip').innerText()).includes('Filed under Computer and Information Sciences, General'), 'a pressed school says where its figure is filed')
  await settled(page)
  await shot(page, `names-${colorScheme}`)

  await choose(page, 'Major', 'business admin')
  await page.keyboard.press('Enter')
  await choose(page, 'Live or work near', 'rhinel')
  await page.keyboard.press('Enter')
  await page.locator('.offer').waitFor()
  await settled(page)
  await shot(page, `offer-${colorScheme}`)
  const before = await rows(page)
  await page.locator('.offer .button').click()
  await page.locator('.offer').waitFor({ state: 'detached' })
  check((await rows(page)) > before, `the offer goes farther: ${before} schools, then ${await rows(page)}`)

  await choose(page, 'Live or work near', '10001')
  await page.keyboard.press('Enter')
  // The list comes back when the pay of the new state has been read.
  await page.locator('.here').waitFor()
  check((await page.getByRole('button', { name: 'Near 10001' }).count()) === 1, 'a ZIP code is a place to start')
  const newYork = await page.locator('.here').innerText()
  check(newYork.includes('Working in New York') && newYork.includes('$66,000') && newYork.includes('About 14% higher than the US.') && (await page.locator('.no-work').count()) === 0, 'New York has its own state card: $66,000, 14% above the US')
  await page.locator('.here').getByRole('button', { name: 'Details' }).click()
  check(/Prices in New York are about \d+% above the US average, so this buys what \$[\d,]+ buys at US average prices\. In the New York area prices are about 13% above\./.test(await page.locator('.here').innerText()) && page.url().includes('area=35620'), 'Details names the price level of the New York area after the state, and the address keeps the area')
  await shot(page, `details-${colorScheme}`)
  await page.locator('.here').getByRole('button', { name: 'Hide details' }).click()
  await page.getByRole('slider').fill('300')
  await settled(page)
  check((await rows(page)) > 200, `300 miles around New York lists ${await rows(page)} schools`)
  await shot(page, `many-${colorScheme}`)

  const link = page.url()
  await page.goto('about:blank')
  await page.goto(link)
  await page.locator('button.row').first().waitFor()
  check((await page.getByRole('combobox', { name: 'Live or work near' }).inputValue()) === '10001, NY' && (await rows(page)) > 200, 'a link opens the same view')
  check(!(await overflows(page)), 'nothing sticks out')

  await page.goto(`${ORIGIN}/#major=nursing&from=Stevens+Point%2C+WI&at=44.52,-89.57&miles=100`)
  await page.locator('button.row', { hasText: 'Covers' }).first().waitFor()
  await page.locator('button.row', { hasText: 'Covers' }).first().click()
  check(/Covers \d+ campuses/.test(await page.locator('.map .tip').innerText()), 'a pressed school says that its figure covers several campuses')
  await settled(page)
  await shot(page, `shared-${colorScheme}`)

  check(problems.length === 0, `no errors${problems.length ? `: ${[...new Set(problems)].join('; ')}` : ''}`)
  await page.close()
}

async function phone(browser, colorScheme) {
  console.log(`phone, ${colorScheme}`)
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, colorScheme })
  const page = await context.newPage()
  const problems = []
  watch(page, problems)
  await page.goto(`${ORIGIN}/${LA_CROSSE}`)
  await page.locator('button.row').first().waitFor()
  check((await count(page)) === '13 schools within 100 miles have data for it. 12 show earnings.', 'the count says the distance')
  await settled(page)
  const ring = await page.locator('.ring').boundingBox()
  const sheet = await page.locator('.panel').boundingBox()
  check(ring.y > 76 && ring.y + ring.height < sheet.y && ring.x >= 0 && ring.x + ring.width <= 390, 'the circle is between the header and the sheet')
  check(!(await overflows(page)), 'nothing sticks out')
  check((await page.locator('.maplibregl-compact-show').count()) === 0, 'the credit is closed')
  await page.locator('.school[data-school="240268"]').tap()
  check((await page.locator('.tip').innerText()).includes('admits 82%'), 'pressing a dot says what it is')
  const tip = await page.locator('.tip').boundingBox()
  check(tip.x >= 0 && tip.x + tip.width <= 390 && tip.y + tip.height < sheet.y, 'the label is in view')
  await shot(page, `phone-list-${colorScheme}`)
  await page.getByRole('combobox', { name: 'Sort by' }).selectOption({ label: 'Nearest' })
  await page.getByRole('checkbox', { name: 'Hide schools without pay' }).check()
  const line = await page.locator('.tools > label').evaluateAll((labels) => labels.map((label) => Math.round(label.getBoundingClientRect().bottom)))
  check(line.length === 2 && Math.abs(line[0] - line[1]) < 8, 'the check box and the menu are on one line, under the field')
  check((await rows(page)) === 12 && (await page.locator('button.row').first().innerText()).includes('UW-La Crosse'), 'the menu and the check box work')
  await page.getByRole('button', { name: 'Raise the list' }).tap()
  await page.waitForTimeout(500)
  await shot(page, `phone-sorted-${colorScheme}`)
  await page.getByRole('button', { name: 'Lower the list' }).tap()
  await page.waitForTimeout(500)

  // A finger that holds still. Playwright has no such gesture, so Chrome's own protocol is used.
  const fingers = await context.newCDPSession(page)
  const touch = (type, points) => fingers.send('Input.dispatchTouchEvent', { type, touchPoints: points })
  await touch('touchStart', [{ x: 120, y: 160 }])
  await page.waitForTimeout(200)
  await touch('touchMove', [{ x: 150, y: 190 }])
  await page.waitForTimeout(600)
  check((await page.locator('.startmenu').count()) === 0, 'dragging the map opens no menu')
  await touch('touchEnd', [])
  await settled(page)
  await touch('touchStart', [{ x: 300, y: 270 }])
  await page.getByText('Nearest town:').waitFor()
  await touch('touchEnd', [])
  await page.waitForTimeout(400)
  const menu = await page.locator('.startmenu').boundingBox()
  check(menu !== null && menu.x >= 0 && menu.x + menu.width <= 390 && menu.y + menu.height < sheet.y, 'a press and hold opens the menu, in view, and letting go leaves it open')
  await shot(page, `phone-spot-${colorScheme}`)
  const before = await page.locator('.summary span span').innerText()
  await page.locator('.startmenu button').tap()
  check((await page.locator('.summary span span').innerText()) !== before && (await page.locator('.startmenu').count()) === 0, 'and it moves the start')
  await page.goto(`${ORIGIN}/?again${LA_CROSSE}`)
  await page.locator('button.row').first().waitFor()
  await settled(page)

  await page.getByRole('button', { name: 'By admission rate' }).tap()
  await page.locator('.scatter svg').waitFor()
  await shot(page, `phone-rate-${colorScheme}`)
  await page.getByRole('button', { name: 'Raise the list' }).tap()
  await page.waitForTimeout(500)
  const covered = await page.evaluate(() => [160, 200, 290, 320].every((y) => document.elementFromPoint(195, y)?.closest('.panel')))
  check(covered, 'the raised sheet covers the map and its labels')
  await shot(page, `phone-rate-up-${colorScheme}`)
  await page.getByRole('button', { name: 'Lower the list' }).tap()
  await page.getByRole('button', { name: /^Near/ }).tap()

  await page.getByRole('button', { name: 'Change' }).tap()
  await shot(page, `phone-change-${colorScheme}`)
  await page.getByRole('combobox', { name: 'Major' }).tap()
  await page.getByRole('combobox', { name: 'Major' }).pressSequentially('information sci')
  check((await page.locator('.change__top b').innerText()) === 'Choose a major', 'a field in use has the screen to itself')
  await shot(page, `phone-search-${colorScheme}`)
  await page.locator('.change').getByRole('option').first().tap()
  await page.getByRole('button', { name: 'Close' }).tap()
  check((await page.locator('.summary b').innerText()) === 'Computer science', 'the header names the new major')
  await page.getByRole('button', { name: 'Raise the list' }).tap()
  await page.waitForTimeout(600)
  check((await page.locator('.panel__body').evaluate((body) => body.scrollTop)) === 0, 'a new list opens at its top')
  await shot(page, `phone-names-${colorScheme}`)
  check(problems.length === 0, `no errors${problems.length ? `: ${[...new Set(problems)].join('; ')}` : ''}`)
  await context.close()
}

async function wholeUS(browser, colorScheme) {
  console.log(`the whole US, ${colorScheme}`)
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, colorScheme })
  const problems = []
  watch(page, problems)
  await page.goto(ORIGIN)
  await page.locator('button.row').first().waitFor()
  check((await count(page)) === '948 schools have data for it. 666 show earnings.', 'the page opens on every school in the US')
  check((await rows(page)) === 666 && (await page.locator('.school').count()) === 666, 'the list and the map leave out the schools without pay')
  check((await page.locator('.say--across').innerText()).startsWith('8 of 10 schools have a median between $58,000 and $96,000.'), 'it says where 8 of 10 schools are')
  check((await page.locator('.paykey--map').innerText()).includes('27 more are in Alaska, Hawaii, Puerto Rico and the Virgin Islands.'), 'the key names the places off the map')
  check((await page.locator('.ring').count()) === 0 && (await page.locator('.here').count()) === 0, 'with no circle and no state card')
  check((await page.getByRole('slider').isDisabled()) && (await page.locator('.distance').innerText()).includes('Whole US'), 'the distance waits for a place')
  check((await page.locator('button.row').first().innerText()).includes('DC'), 'the list has states in place of miles')
  check((await page.getByRole('button', { name: /^Median 4 years out/ }).count()) === 1, 'the pay columns say they are medians')
  await settled(page)
  await shot(page, `whole-${colorScheme}`)

  await choose(page, 'Find a school or a state', 'madison')
  const first = await page.getByRole('option').first().innerText()
  check(first.includes('UW-Madison') && first.includes('$101,000 for accounting'), 'the field finds a school with its pay')
  await shot(page, `whole-find-${colorScheme}`)
  await page.keyboard.press('Enter')
  check((await page.locator('button.row.is-on b').innerText()) === 'UW-Madison' && (await page.locator('.map .tip').innerText()).startsWith('UW-Madison · $101,000'), 'picking it marks it in the list and on the map')
  check((await page.locator('.row__more').innerText()) === 'All 97 majors here ›', 'its row links to its page')
  await settled(page)
  await shot(page, `whole-picked-${colorScheme}`)

  await page.locator('.row__more').click()
  await page.locator('.rows--page button.row').first().waitFor()
  check((await page.locator('.page__name h2').innerText()) === 'UW-Madison', 'the page names the school')
  check(/^\d+ of 70 majors here have a higher median/.test(await page.locator('.say').innerText()), 'and compares its majors with the US')
  check((await rows(page)) === 70 && (await page.locator('.rows--page .across').count()) > 50, 'the 70 majors with pay, with where 8 of 10 schools are')
  await settled(page)
  await shot(page, `page-${colorScheme}`)
  await page.getByRole('checkbox', { name: 'Hide majors without pay' }).uncheck()
  check((await rows(page)) === 97, 'and all 97 with the box cleared')
  await page.getByRole('searchbox', { name: 'Find a major' }).fill('computer sci')
  await page.locator('.rows--page button.row').first().click()
  await page.locator('[data-testid="count"]').waitFor()
  check(page.url().includes('major=computer-science') && (await page.locator('button.row.is-on b').innerText()) === 'UW-Madison', 'a major on the page opens its list, with the school marked')

  await page.goto(`${ORIGIN}/?state`)
  await page.locator('button.row').first().waitFor()
  await choose(page, 'Find a school or a state', 'wiscon')
  await page.keyboard.press('Enter')
  check((await count(page)) === '26 schools in Wisconsin have data for it. 19 show earnings.' && (await rows(page)) === 19, 'a state narrows the list')
  check((await page.locator('.school.is-faint').count()) === 666 - 19, 'and the other schools are faint on the map')
  await settled(page)
  await shot(page, `whole-state-${colorScheme}`)
  await page.getByRole('button', { name: 'Clear: show every school' }).click()
  check((await rows(page)) === 666, 'clearing it shows every school again')

  await choose(page, 'Live or work near', 'madison, w')
  await page.keyboard.press('Enter')
  check((await count(page)) === '25 schools have data for it. 15 show earnings.' && (await rows(page)) === 25, 'a place narrows the list to 100 miles, schools without pay shown')
  check((await page.locator('.ring').count()) === 1 && (await page.locator('.here').count()) === 1 && (await page.getByRole('button', { name: 'Near Madison' }).count()) === 1, 'with the circle and the state card')
  await page.getByRole('slider').fill('325')
  check((await rows(page)) === 666 && (await page.locator('.ring').count()) === 0 && (await page.locator('.distance').innerText()).includes('Whole US'), 'the last stop of the slider is the whole US')
  await page.getByRole('slider').fill('50')
  await page.getByRole('button', { name: 'Clear the place: show the whole US' }).click()
  check(!page.url().includes('from=') && (await rows(page)) === 666, 'clearing the place goes back to the whole US')

  await choose(page, 'Find a school or a state', 'american samoa')
  check((await page.getByRole('option').first().innerText()).includes('No data for this major'), 'so does a place with no school in the major’s list')
  await page.keyboard.press('Escape')
  await choose(page, 'Find a school or a state', 'dakota state madison')
  check((await page.getByRole('option').first().innerText()).includes('No data for this major'), 'a school not in the major’s list says it has no data for it')
  await page.keyboard.press('Enter')
  await page.locator('.rows--page button.row').first().waitFor()
  check((await page.locator('.page__name h2').innerText()) === 'Dakota State University', 'and opens on its page')
  await page.getByRole('button', { name: /^‹ Back to accounting/ }).click()
  await page.locator('[data-testid="count"]').waitFor()

  await page.getByRole('button', { name: 'By admission rate' }).click()
  await page.locator('.scatter svg').waitFor()
  check((await page.locator('.scatter .far, .scatter .dot').count()) === 532, 'the admission view has every counted college')
  check(!(await overflows(page)), 'nothing sticks out')
  check(problems.length === 0, `no errors${problems.length ? `: ${[...new Set(problems)].join('; ')}` : ''}`)
  await page.close()

  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, colorScheme })
  const phone = await context.newPage()
  watch(phone, problems)
  await phone.goto(ORIGIN)
  await phone.locator('button.row').first().waitFor()
  check((await phone.locator('.summary span span').innerText()) === 'Whole US', 'on a phone, the header says the whole US')
  check((await phone.locator('.offer').innerText()).includes('Add a town'), 'and the list offers to add a town')
  await settled(phone)
  check(!(await overflows(phone)), 'nothing sticks out on a phone')
  await phone.getByRole('button', { name: 'Raise the list' }).tap()
  await phone.waitForTimeout(600)
  await shot(phone, `phone-whole-${colorScheme}`)
  await phone.goto(`${ORIGIN}/?page#view=school&school=240444`)
  await phone.locator('.rows--page button.row').first().waitFor()
  check((await phone.locator('.summary b').innerText()) === 'UW-Madison' && !(await overflows(phone)), 'a school’s page fits a phone')
  await phone.getByRole('button', { name: 'Raise the list' }).tap()
  await phone.waitForTimeout(600)
  await shot(phone, `phone-page-${colorScheme}`)
  check(problems.length === 0, `no errors on a phone${problems.length ? `: ${[...new Set(problems)].join('; ')}` : ''}`)
  await context.close()
}

async function rare(browser) {
  console.log('majors with few figures')
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, colorScheme: 'light' })
  const problems = []
  watch(page, problems)
  const open = async (major, view, from = 'from=Milwaukee%2C+WI&at=43.06,-87.97', name = '') => {
    await page.goto(`${ORIGIN}/?${major}-${view}${name}#major=${major}&${from}&miles=200&view=${view}`)
    await page.locator('.bar').waitFor()
    await settled(page)
    await shot(page, `rare-${major}-${view}${name}`)
  }
  await open('elementary-and-secondary-education', 'rate')
  check((await page.locator('.typical-pay').count()) === 2, 'a smaller major has two groups')
  await open('medical-imaging-and-therapy', 'rate')
  check((await page.locator('.say').innerText()).startsWith('Too few') && (await page.locator('.typical-pay').count()) === 0, 'a small one has dots and no typical figure')
  await open('history', 'near')
  check((await page.locator('.no-work').innerText()) === 'Too few history graduates in the Census sample to show pay in Wisconsin.', 'a Wisconsin major without a state figure says why')
  await open('accounting', 'near', 'from=Anchorage%2C+AK&at=61.22,-149.86', '-alaska')
  check((await page.locator('.no-work').innerText()) === 'Too few accounting graduates in the Census sample to show pay in Alaska.', 'a state with too few people in the sample says why')
  await open('accounting', 'near', 'from=San+Juan%2C+PR&at=18.47,-66.11', '-puerto-rico')
  check((await page.locator('.no-work').innerText()) === 'No pay for working in Puerto Rico yet.' && (await page.locator('.here').count()) === 0, 'a territory has no state card, and the line says so')
  await open('data-science-and-analytics', 'near')
  check((await count(page)).includes('earnings.') && (await page.locator('.offer').count()) === 0, 'a major without pay lists its schools')
  await open('data-science-and-analytics', 'rate')
  check((await page.locator('.say').innerText()).startsWith('No college'), 'and says so in the admission view')
  check(problems.length === 0, `no errors${problems.length ? `: ${[...new Set(problems)].join('; ')}` : ''}`)
  await page.close()
}

async function trouble(browser) {
  console.log('without a connection')
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await page.route('**/data/majors/**', (route) => route.abort())
  await page.goto(`${ORIGIN}/${LA_CROSSE}`)
  await page.getByRole('alert').waitFor()
  check((await page.getByRole('alert').innerText()).includes('did not load'), 'a failed file is said')
  await page.unroute('**/data/majors/**')
  await page.getByRole('button', { name: 'Try again' }).click()
  await page.locator('button.row').first().waitFor()
  check((await rows(page)) === 13, 'and can be asked for again')
  await page.close()

  const other = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  await other.route('**/data/work/**', (route) => route.abort())
  await other.goto(`${ORIGIN}/${LA_CROSSE}`)
  await other.getByRole('alert').waitFor()
  check((await other.locator('button.row').count()) === 0, 'the list waits for the pay of the state')
  await other.unroute('**/data/work/**')
  await other.getByRole('button', { name: 'Try again' }).click()
  await other.locator('.here').waitFor()
  check((await rows(other)) === 13 && (await other.locator('.here').innerText()).includes('$64,000'), 'and shows it when the file comes')
  await other.close()
}

async function sizes(browser) {
  console.log('other window sizes')
  for (const [width, height] of [[1000, 640], [1920, 1080], [820, 1180], [320, 640]]) {
    const page = await browser.newPage({ viewport: { width, height }, colorScheme: 'light' })
    const views = {
      near: '#major=computer-science&from=La+Crosse%2C+WI&at=43.825,-91.225&miles=100',
      rate: '#major=computer-science&from=La+Crosse%2C+WI&at=43.825,-91.225&miles=100&view=rate',
      whole: '#major=computer-science',
      page: '#major=computer-science&view=school&school=240444',
    }
    for (const [view, hash] of Object.entries(views)) {
      await page.goto(`${ORIGIN}/?${view}${hash}`)
      await page.locator(view === 'rate' ? '.scatter svg' : 'button.row').first().waitFor()
      await settled(page)
      check(!(await overflows(page)), `${width} by ${height}, ${view}: nothing sticks out`)
      await shot(page, `size-${width}-${view}`)
    }
    await page.close()
  }
}

await mkdir(OUT, { recursive: true })
const server = await startPreview()
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  for (const colorScheme of ['light', 'dark']) {
    await desktop(browser, colorScheme)
    await phone(browser, colorScheme)
    await wholeUS(browser, colorScheme)
  }
  await rare(browser)
  await trouble(browser)
  await sizes(browser)
} finally {
  await browser.close()
  server.kill()
}
console.log(failures === 0 ? 'Smoke test passed.' : `${failures} checks failed.`)
process.exitCode = failures === 0 ? 0 : 1
