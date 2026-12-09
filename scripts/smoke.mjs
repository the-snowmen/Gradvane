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
  await page.goto(ORIGIN)
  await page.locator('button.row').first().waitFor()
  check((await count(page)) === '13 schools teach it. 12 show earnings.', 'opens on accounting near La Crosse, 13 schools')
  check((await rows(page)) === 13 && (await page.locator('.school').count()) === 13, 'the list and the map have the same 13 schools')
  check((await page.locator('.here').innerText()).includes('$64,000'), 'the Wisconsin card shows $64,000')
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
  check((await page.locator('.paykey--map').innerText()).replace(/\s+/g, ' ') === 'Pay 4 years after graduating Under $50k $50k to $70k $70k to $90k $90k or more No pay figure', 'the key over the map names the four ranges')
  await page.getByRole('button', { name: 'Miles', exact: true }).click()
  const numbers = (await miles()).slice(0, 12).map(Number)
  check(numbers.every((n, i) => i === 0 || n >= (numbers[i - 1] || 0)), `pressing Miles puts the nearest first: ${numbers.join(', ')}`)
  check((await page.locator('button.row').last().innerText()).includes('Not shown'), 'and the school without pay stays last')
  check((await spots()) === spotsBefore, 'the dots stay where they are')
  await page.getByRole('button', { name: /^Miles/ }).click()
  check((await miles())[0] === String(Math.max(...numbers)), 'pressing it again turns the order around')
  for (const by of ['School', '1 year out', 'Work in state', '4 years out', 'Miles']) {
    const before = await page.locator('.row--head').evaluate((head) => head.offsetHeight)
    await page.getByRole('button', { name: by, exact: true }).click()
    const after = await page.locator('.row--head').evaluate((head) => head.offsetHeight)
    check(before === after && page.url().includes('sort=') !== (by === '4 years out'), `sorting by ${by} keeps the height of the header`)
    const gap = await page.locator('.head__end').evaluateAll((ends) => {
      const names = ends.map((end) => end.parentElement.getBoundingClientRect())
      return Math.min(...names.slice(1).map((name, i) => name.left - names[i].right))
    })
    check(gap >= 6, `and the names of the columns do not touch: ${gap.toFixed(0)} pixels`)
  }
  await page.getByRole('button', { name: /^Miles/ }).click()
  await page.getByRole('checkbox', { name: 'Hide schools without pay' }).check()
  check((await rows(page)) === 12 && (await page.locator('.school').count()) === 12 && !(await page.locator('.paykey--map').innerText()).includes('No pay'), 'the check box hides the school without pay in the list, on the map and in the key')
  check((await count(page)) === '13 schools teach it. 12 show earnings.', 'the count still says how many teach it')
  await page.mouse.move(1270, 790)
  await shot(page, `sorted-${colorScheme}`)
  await page.reload()
  await page.locator('button.row').first().waitFor()
  check((await rows(page)) === 12 && (await miles())[0] === String(Math.max(...numbers)), 'the address keeps the order and the check box')
  await page.getByRole('checkbox', { name: 'Hide schools without pay' }).uncheck()
  await page.getByRole('button', { name: '4 years out', exact: true }).click()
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
  check((await page.getByRole('combobox', { name: 'Start from' }).inputValue()) === town && Math.abs(lon - wanted[0]) < 0.001 && Math.abs(lat - wanted[1]) < 0.001, `a right-click starts from the spot itself, named ${town}`)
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
  await choose(page, 'Start from', 'rhinel')
  await page.keyboard.press('Enter')
  await page.locator('.offer').waitFor()
  await settled(page)
  await shot(page, `offer-${colorScheme}`)
  const before = await rows(page)
  await page.locator('.offer .button').click()
  await page.locator('.offer').waitFor({ state: 'detached' })
  check((await rows(page)) > before, `the offer goes farther: ${before} schools, then ${await rows(page)}`)

  await choose(page, 'Start from', '10001')
  await page.keyboard.press('Enter')
  check((await page.getByRole('button', { name: 'Near 10001' }).count()) === 1, 'a ZIP code is a place to start')
  check((await page.locator('.here').count()) === 0, 'New York has no state card')
  await page.getByRole('slider').fill('300')
  await settled(page)
  check((await rows(page)) > 200, `300 miles around New York lists ${await rows(page)} schools`)
  await shot(page, `many-${colorScheme}`)

  const link = page.url()
  await page.goto('about:blank')
  await page.goto(link)
  await page.locator('button.row').first().waitFor()
  check((await page.getByRole('combobox', { name: 'Start from' }).inputValue()) === '10001, NY' && (await rows(page)) > 200, 'a link opens the same view')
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
  await page.goto(ORIGIN)
  await page.locator('button.row').first().waitFor()
  check((await count(page)) === '13 schools within 100 miles teach it. 12 show earnings.', 'the count says the distance')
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
  check((await page.locator('.tools').evaluate((tools) => tools.offsetHeight)) < 45, 'the check box and the menu are on one line')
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
  await page.goto(`${ORIGIN}/?again`)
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

async function rare(browser) {
  console.log('majors with few figures')
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, colorScheme: 'light' })
  const problems = []
  watch(page, problems)
  const open = async (major, view) => {
    await page.goto(`${ORIGIN}/?${major}-${view}#major=${major}&from=Milwaukee%2C+WI&at=43.06,-87.97&miles=200&view=${view}`)
    await page.locator('.bar').waitFor()
    await settled(page)
    await shot(page, `rare-${major}-${view}`)
  }
  await open('elementary-and-secondary-education', 'rate')
  check((await page.locator('.typical-pay').count()) === 2, 'a smaller major has two groups')
  await open('medical-imaging-and-therapy', 'rate')
  check((await page.locator('.say').innerText()).startsWith('Too few') && (await page.locator('.typical-pay').count()) === 0, 'a small one has dots and no typical figure')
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
  await page.goto(ORIGIN)
  await page.getByRole('alert').waitFor()
  check((await page.getByRole('alert').innerText()).includes('did not load'), 'a failed file is said')
  await page.unroute('**/data/majors/**')
  await page.getByRole('button', { name: 'Try again' }).click()
  await page.locator('button.row').first().waitFor()
  check((await rows(page)) === 13, 'and can be asked for again')
  await page.close()
}

async function sizes(browser) {
  console.log('other window sizes')
  for (const [width, height] of [[1000, 640], [1920, 1080], [820, 1180], [320, 640]]) {
    const page = await browser.newPage({ viewport: { width, height }, colorScheme: 'light' })
    for (const view of ['near', 'rate']) {
      await page.goto(`${ORIGIN}/?${view}#major=computer-science&from=La+Crosse%2C+WI&at=43.825,-91.225&miles=100&view=${view}`)
      await page.locator(view === 'near' ? 'button.row' : '.scatter svg').first().waitFor()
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
