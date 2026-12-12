// Headless smoke test: serves dist/ with `vite preview`, drives the installed Chrome
// through the main flows and saves screenshots in scripts/out/.
//
//   npm run build && npm run smoke
//
// Needs Google Chrome installed (playwright-core drives it; no browser download).

import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, readFile } from 'node:fs/promises'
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

/** The figures over the list, on one line: "13 schools teach it 12 show pay About 550 graduates". */
const count = async (page) => (await page.locator('[data-testid="count"]').innerText()).replace(/\s+/g, ' ').trim()
/** What "About these figures" says, read with the notes open, then closed again. */
async function figureNotes(page) {
  await page.getByRole('button', { name: 'About these figures' }).click()
  const text = (await page.locator('.pop').innerText()).replace(/\s+/g, ' ')
  await page.keyboard.press('Escape')
  return text
}
const rows = (page) => page.locator('button.row').count()
/** Opens About, Data or Credits from the menu in the panel's heading. */
async function openPage(page, name) {
  await page.getByRole('button', { name: 'About, data and credits' }).click()
  await page.getByRole('menuitem', { name }).click()
}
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

/**
 * The schools the map draws, from its layer of dots: id, what the dot shows, whether it is faint,
 * and where it is in the window, moved apart as the map draws it.
 */
const mapDots = (page) =>
  page.evaluate(() => {
    const map = document.querySelector('.map').__map
    const { left, top } = map.getCanvas().getBoundingClientRect()
    return (map.getSource('dots')?.serialize().data.features ?? [])
      .filter((feature) => feature.properties.school)
      .map(({ geometry, properties: { school, kind, faint, dx, dy } }) => {
        const at = map.project(geometry.coordinates)
        return { id: school, kind, faint, dx, dy, x: left + at.x + dx, y: top + at.y + dy }
      })
  })

/** Presses a school's dot on the map, with the mouse or a finger, once the map has drawn it. */
async function pressDot(page, id, { tap = false } = {}) {
  await settled(page)
  const dot = (await mapDots(page)).find((one) => one.id === id)
  if (tap) await page.touchscreen.tap(dot.x, dot.y)
  else await page.mouse.click(dot.x, dot.y)
}

/** The box of the circle of the distance in the window, from the map's layer of it. Null with no circle. */
const ringBox = (page) =>
  page.evaluate(() => {
    const map = document.querySelector('.map').__map
    const ring = map.getSource('ring')?.serialize().data.features[0]
    if (!ring) return null
    const { left, top } = map.getCanvas().getBoundingClientRect()
    const points = ring.geometry.coordinates[0].map((at) => map.project(at))
    const [xs, ys] = [points.map((p) => left + p.x), points.map((p) => top + p.y)]
    const [x, y] = [Math.min(...xs), Math.min(...ys)]
    return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }
  })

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
  // A match, not the row under the places that is always there.
  await page.locator('.drop__list [role="option"]').first().waitFor()
}

async function desktop(browser, colorScheme) {
  console.log(`desktop, ${colorScheme}`)
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, colorScheme })
  const problems = []
  watch(page, problems)
  await page.goto(`${ORIGIN}/${LA_CROSSE}`)
  await page.locator('button.row').first().waitFor()
  check((await count(page)) === '13 schools teach it 12 show pay About 550 graduates with federal aid', 'a link opens on accounting near La Crosse, 13 schools, and says how many graduates the pay is for')
  check((await rows(page)) === 13 && (await mapDots(page)).length === 13, 'the list and the map have the same 13 schools')
  const moved = (await mapDots(page)).map((dot) => Math.hypot(dot.dx, dot.dy))
  check(moved.some((far) => far > 3) && Math.max(...moved) <= 15, `the dots of one town are moved apart, by no more than 5 miles: at most ${Math.max(...moved).toFixed(1)} px`)
  const card = page.locator('.here')
  check((await card.innerText()).replace(/\s+/g, ' ').startsWith('Working in Wisconsin Accounting graduates from any school, ages 24 to 28 $64,000 WI $67,000 all states No clear difference'), 'the Wisconsin line shows $64,000 beside the figure for the same people in all states, from any school')
  const parts = await card.locator('.here__part').evaluateAll((spans) => spans.map((span) => span.getClientRects().length))
  check(parts.length === 2 && parts.every((lines) => lines === 1), 'who the line is for breaks only in the major or between its parts')
  const closed = (await card.boundingBox()).height
  check(closed < 80 && !(await card.innerText()).includes('likely between'), `the line is one row until it is opened: ${Math.round(closed)} px`)
  await card.getByRole('button', { name: 'Details' }).click()
  check((await card.innerText()).includes('Wisconsin: median likely between $60,000 and $68,000, from 89 people. All states: between $65,000 and $68,000, from 4,881 people.') && (await card.innerText()).includes('Prices in Wisconsin'), 'Details shows the ranges, the people and the prices')
  check(!(await card.innerText()).includes(' area prices'), 'a link without a metro area shows the state prices alone')
  await card.getByRole('button', { name: 'Hide details' }).click()
  check((await card.boundingBox()).height === closed, 'and closes again')
  check((await page.locator('.rows .mark-name').allTextContents()).join(' | ') === 'All US graduates $76,000' && (await page.locator('.rows .state-mark').count()) === 0, 'the scale names the line of all US graduates, and pay in the state has no line in the rows')
  const named = await page.locator('.row--head > svg').evaluate((svg) => {
    const [name, line] = [svg.querySelector('.mark-name').getBoundingClientRect(), document.querySelector('button.row .us-mark').getBoundingClientRect()]
    return Math.round(Math.abs((name.left + name.right) / 2 - line.left))
  })
  check(named <= 2, `its name sits over its line: ${named} px off`)
  const about = await figureNotes(page)
  check(
    about.startsWith('About these figures Each school, and All US graduates: graduates with a bachelor’s degree who had federal aid, 1 or 4 years after they finished, wherever they work now.') &&
      about.includes('Working in Wisconsin, and all states: everyone aged 24 to 28 with the degree and no higher one, from any school, by where their job is.') &&
      about.includes('They count different people. Compare a school with All US graduates, and Wisconsin with all states.') &&
      about.includes('Sources: College Scorecard, October 2026; Census Bureau. Data page'),
    'the notes open with whom each kind of figure counts',
  )
  check((await page.locator('.pop li b').allTextContents()).join(' | ') === 'Each school, and All US graduates: | Working in Wisconsin, and all states:', 'and name the two kinds in bold')
  const hint = page.locator('.maphint')
  check((await hint.innerText()).trim().startsWith('Right-click the map to search near that spot.'), 'the map says that a right-click searches near a spot')
  check((await page.locator('.covers').count()) === 0, 'a major with one federal name has no note')
  await settled(page)
  const ring = await ringBox(page)
  check(ring.x > 636 && ring.x + ring.width < 1280 && ring.y > 0 && ring.y + ring.height < 800, 'the circle is in the part of the map the panel leaves free')

  await pressDot(page, '240268')
  check((await page.locator('button.row.is-on b').innerText()) === 'UW-Eau Claire', 'pressing a dot marks its row')
  const clear = await page.evaluate(() => {
    const pressed = document.querySelector('li.has-more')
    const text = Math.max(...[...pressed.querySelectorAll('.row__name b, .row__name small')].map((line) => line.getBoundingClientRect().bottom))
    return Math.round(pressed.querySelector('.row__more').getBoundingClientRect().top - text)
  })
  check(clear >= 2, `and the button to its page is under its name, not over it: ${clear} px apart`)
  const tip = (await page.locator('.tip').innerText()).split('\n')
  check(tip[0] === 'UW-Eau Claire · $83,000 · admits 82%' && /^Pay is for about [\d,]+ graduates with federal aid$/.test(tip[1]), `and says its pay, its admission rate and how many graduates: ${tip[1]}`)
  await page.mouse.move(1270, 790)
  await shot(page, `list-${colorScheme}`)

  // ---- how the schools spread
  const spread = page.locator('.spread')
  const spreadFacts = () =>
    spread.evaluate((box) => ({
      caption: box.querySelector('h2').textContent,
      keys: box.querySelector('.spread__keys').textContent,
      bars: box.querySelectorAll('rect.spread__bar').length,
      dots: box.querySelectorAll('.spread__dot').length,
      mark: box.querySelector('.mark-name').textContent,
      name: box.querySelector('.spread__name')?.textContent ?? null,
      inside: [...box.querySelectorAll('circle, rect, text')].every((el) => el.getBoundingClientRect().left >= box.getBoundingClientRect().left - 1 && el.getBoundingClientRect().right <= box.getBoundingClientRect().right + 1),
    }))
  const paid = await page.locator('button.row .pay').count()
  let bars = await spreadFacts()
  check(bars.caption === 'How 666 US schools spread' && bars.keys.startsWith('US schoolsNear La CrosseAll US graduates') && bars.dots === paid, `a chart over the list counts every US school, with a dot for each school listed: ${bars.caption}`)
  check(bars.bars > 15 && bars.mark === 'All US graduates $76,000' && bars.inside, `its bars are ranges of pay, with the mark the list has: ${bars.bars} bars`)
  await page.locator('button.row').first().hover()
  bars = await spreadFacts()
  const firstName = await page.locator('button.row b').first().innerText()
  check(bars.name !== null && bars.name.startsWith(`${firstName} $`) && bars.inside, `pointing at a row names its school on the chart: ${bars.name}`)
  await shot(page, `spread-${colorScheme}`)
  await spread.locator('.spread__dot').first().hover()
  check((await page.locator('button.row.is-pointed').count()) === 1, 'and pointing at a dot marks its row')
  await spread.locator('.spread__hit').nth(4).hover()
  const barTip = await spread.locator('.spread__tip').innerText()
  check(/^\$\d+k to \$\d+k: \d+ schools?$/.test(barTip) && (await spread.locator('.spread__bar--on').count()) === 1, `pointing at a bar says what it holds: ${barTip}`)
  check((await spread.locator('.spread__grid').count()) === 1 && /^\d+ schools?$/.test(await spread.locator('svg text.tick').first().textContent()), 'a line across the bars counts schools')
  await spread.getByRole('button', { name: 'Hide the chart' }).click()
  check(!(await spread.locator('.spread__keys').isVisible()) && (await spread.getByRole('group', { name: 'What the chart measures' }).count()) === 0, 'the chart can be hidden')
  await spread.getByRole('button', { name: 'Show the chart' }).click()
  await spread.locator('rect.spread__bar').first().waitFor()
  check((await spread.locator('rect.spread__bar').count()) === bars.bars, 'and shown again, the same')
  await spread.getByRole('button', { name: '1 year out' }).click()
  await page.mouse.move(1270, 790)
  bars = await spreadFacts()
  check(page.url().includes('spread=year1') && bars.caption === 'How 494 US schools spread' && bars.keys.endsWith('Median pay 1 year out at each school') && bars.mark === 'All US graduates $61,000', `the switch goes to pay 1 year out, and the address keeps it: ${bars.caption}`)
  await spread.getByRole('button', { name: 'Admission rate' }).click()
  bars = await spreadFacts()
  check(bars.caption === 'How 532 US schools spread' && !bars.keys.includes('All US graduates') && bars.mark === 'Half of schools admit under 79%' && bars.inside, `and to the admission rate, with the schools the admission view counts: ${bars.caption}`)
  await shot(page, `spread-rate-${colorScheme}`)
  await spread.getByRole('button', { name: '4 years out' }).click()
  check(!page.url().includes('spread=') && !(await overflows(page)), 'pay 4 years out is what it starts on')
  await page.mouse.move(1270, 790)

  // ---- order, hiding and the key
  const miles = () => page.locator('button.row .num:nth-child(2)').allInnerTexts()
  const spots = async () => (await mapDots(page)).map((dot) => `${dot.id} ${dot.x.toFixed(1)} ${dot.y.toFixed(1)}`).toSorted().join()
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
  check((await rows(page)) === 12 && (await mapDots(page)).length === 12 && !(await page.locator('.paykey--map').innerText()).includes('No pay'), 'the check box hides the school without pay in the list, on the map and in the key')
  check((await count(page)) === '13 schools teach it 12 show pay About 550 graduates with federal aid', 'the count still says how many teach it')
  await page.mouse.move(1270, 790)
  await shot(page, `sorted-${colorScheme}`)

  // ---- what the last column shows
  const lastCells = () => page.locator('button.row > .num:last-child').allInnerTexts()
  const headHeight = await page.locator('.row--head').evaluate((head) => head.offsetHeight)
  await page.getByRole('button', { name: 'Change what this column shows' }).click()
  const choices = await page.getByRole('menuitemradio').allInnerTexts()
  check(choices.join('|') === 'Work in state|Net price, a year|Debt for this major, whole degree|Debt, all majors, whole degree|Tuition, in state, a year|Tuition, out of state, a year', `the last column offers six figures, each cost with what it is for: ${choices.join(', ')}`)
  check((await page.getByRole('menuitemradio', { checked: true }).innerText()) === 'Work in state', 'and marks the one it shows')
  await shot(page, `column-menu-${colorScheme}`)
  await page.getByRole('menuitemradio', { name: 'Net price' }).click()
  await page.waitForFunction(() => [...document.querySelectorAll('button.row > .num:last-child')].some((cell) => cell.textContent.startsWith('$')))
  const nets = await lastCells()
  check(nets.length === 12 && nets.every((text) => /^\$[\d,]+00$|^–$/.test(text)) && (await page.getByRole('menu').count()) === 0, `choosing Net price shows it for each school and closes the menu: ${nets.slice(0, 3).join(', ')}`)
  check(page.url().includes('last=net') && (await miles())[0] === String(Math.max(...numbers)), 'the address keeps the choice, and the order stays')
  check((await figureNotes(page)).includes('Net price: a year after grants, for students with federal aid, in state at public colleges.'), 'the notes say what a net price is')
  check((await page.locator('.head-last .head').innerText()).replace(/\s+/g, ' ') === 'A year Net price', 'the heading says over its name that the net price is for a year')
  await page.getByRole('button', { name: 'Net price, a year', exact: true }).click()
  const sortedNets = (await lastCells()).filter((text) => text !== '–').map((text) => Number(text.replace(/\D/g, '')))
  check(sortedNets.every((net, i) => i === 0 || net >= sortedNets[i - 1]) && page.url().includes('sort=net-up'), `pressing its name puts the lowest net price first: ${sortedNets.slice(0, 3).join(', ')}`)
  const cutCells = await page.locator('button.row > .num:last-child').evaluateAll((cells) => cells.filter((cell) => cell.scrollWidth > cell.clientWidth + 1).length)
  check(cutCells === 0 && !(await overflows(page)) && (await page.locator('.row--head').evaluate((head) => head.offsetHeight)) === headHeight, 'the figures fit the column, and the header keeps its height')
  await page.mouse.move(1270, 790)
  await shot(page, `column-${colorScheme}`)
  await page.getByRole('button', { name: 'Change what this column shows' }).click()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  const debts = await lastCells()
  check(page.url().includes('last=debt') && !page.url().includes('sort=net') && debts.some((text) => /^\$[\d,]+00$/.test(text)), `the arrow keys choose too, and an order by a figure that left goes back to highest pay: ${debts.slice(0, 3).join(', ')}`)
  for (const [choice, heading] of [['Debt, all majors', 'Debt, all majors, whole degree'], ['Tuition, out of state', 'Out-of-state tuition, a year']]) {
    await page.getByRole('button', { name: 'Change what this column shows' }).click()
    await page.getByRole('menuitemradio', { name: choice }).click()
    await page.waitForFunction(() => [...document.querySelectorAll('button.row > .num:last-child')].some((cell) => cell.textContent.startsWith('$')))
    const shown = await lastCells()
    // The heading may run out to the left on a line where the heading beside it has nothing. What counts is the words on the same line.
    const head = await page.locator('.head-last').evaluate((box) => {
      const words = (el) => {
        const out = [...el.querySelectorAll('svg')].map((mark) => mark.getBoundingClientRect())
        const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
        for (let node = walk.nextNode(); node; node = walk.nextNode()) {
          const range = document.createRange()
          range.selectNodeContents(node)
          out.push(...range.getClientRects())
        }
        return out.filter((rect) => rect.width > 0)
      }
      const beside = words(box.previousElementSibling)
      const gaps = words(box.querySelector('.head')).flatMap((own) => beside.filter((other) => own.bottom > other.top + 1 && own.top < other.bottom - 1).map((other) => own.left - other.right))
      return { height: box.closest('.row--head').offsetHeight, cut: box.scrollWidth > box.clientWidth + 1, left: Math.min(...gaps) }
    })
    check(shown.every((text) => /^\$[\d,]+$|^–$/.test(text)) && (await page.getByRole('button', { name: heading, exact: true }).count()) === 1, `${choice} shows a figure for each school: ${shown.slice(0, 3).join(', ')}`)
    // "Out-of-state tuition" under "A year" is four lines, one more than the row of headings holds without growing.
    const taller = choice === 'Tuition, out of state' ? 12 : 0
    check(head.height >= headHeight && head.height <= headHeight + taller && !head.cut && head.left >= 6, `and its name fits the heading: ${head.left.toFixed(0)} pixels from the next, ${head.height - headHeight} taller`)
    if (choice === 'Debt, all majors') await shot(page, `column-debt-${colorScheme}`)
  }
  await page.getByRole('button', { name: 'Change what this column shows' }).click()
  await page.keyboard.press('Escape')
  check((await page.getByRole('menu').count()) === 0, 'Escape closes the menu')
  await page.getByRole('button', { name: 'Change what this column shows' }).click()
  await page.getByRole('menuitemradio', { name: 'Work in state' }).click()
  await page.getByRole('button', { name: /^Miles/ }).click()
  await page.getByRole('button', { name: /^Miles/ }).click()
  check(!page.url().includes('last=') && (await miles())[0] === String(Math.max(...numbers)), 'back on the share who work in state, farthest first')

  // ---- the list as a file
  const foot = await page.locator('.foot').getByRole('button').allInnerTexts()
  check(foot.join('|') === 'About these figures|Download CSV|Copy link', `the foot has the notes, the list as a file and a link: ${foot.join(', ')}`)
  const [saved] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download CSV' }).click()])
  const file = (await readFile(await saved.path(), 'utf8')).trimEnd().split('\n')
  check(saved.suggestedFilename() === 'gradvane-accounting-100-miles-from-la-crosse-wi.csv', `the file is named after the list: ${saved.suggestedFilename()}`)
  check(file[0] === 'school,state,miles,median_1yr,median_4yr,share_working_in_state,unitid,major,cip4,source', 'it has the columns on screen, then the federal ID, the code and the release')
  const shownNames = await page.locator('button.row b').evaluateAll((names) => names.map((name) => name.title))
  check(file.length === 13 && file.slice(1).map((line) => line.split(',')[0]).join('|') === shownNames.join('|'), `and the ${file.length - 1} schools listed, in the order shown`)
  await page.reload()
  await page.locator('button.row').first().waitFor()
  check((await rows(page)) === 12 && (await miles())[0] === String(Math.max(...numbers)), 'the address keeps the order and the check box')
  await page.getByRole('checkbox', { name: 'Hide schools without pay' }).uncheck()
  await page.getByRole('button', { name: 'Median 4 years out', exact: true }).click()
  await settled(page)

  // ---- start from a spot
  await settled(page)
  const hintBox = await page.locator('.maphint').boundingBox()
  const over = await page.evaluate(({ x, y, width, height }) => {
    const hits = (other) => other && !(other.right <= x || other.left >= x + width || other.bottom <= y || other.top >= y + height)
    return ['.paykey--map', '.maplibregl-ctrl-attrib', '.panel', '.maplibregl-ctrl-top-right'].filter((found) => hits(document.querySelector(found)?.getBoundingClientRect()))
  }, hintBox)
  check(over.length === 0 && hintBox.x >= 652 && hintBox.x + hintBox.width < 1280, `the tip covers nothing else${over.length ? `: it is over ${over}` : ''}`)
  await page.mouse.click(820, 520, { button: 'right' })
  await page.getByText('Nearest town:').waitFor()
  check((await page.locator('.maphint').count()) === 0, 'the tip goes away once the map was right-clicked')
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

  // ---- or from the last row under the places
  const placeField = page.getByRole('combobox', { name: 'Live or work near' })
  await placeField.click()
  const spotRow = page.getByRole('option', { name: /^Pick a spot on the map/ })
  check((await spotRow.innerText()).replace(/\s+/g, ' ').trim() === 'Pick a spot on the map Or right-click the map.', 'the last row under the places picks a spot on the map, and names the right-click')
  await shot(page, `spot-row-${colorScheme}`)
  await spotRow.click()
  const bar = page.locator('.pickbar')
  check((await bar.innerText()).replace(/\s+/g, ' ').trim() === 'Click the map to search near that spot. Cancel' && (await page.locator('.drop').count()) === 0 && (await page.locator('.is-picking').count()) === 1, 'choosing it closes the list and asks for a click on the map')
  const barBox = await bar.boundingBox()
  check((await page.evaluate(() => document.activeElement?.textContent)) === 'Cancel' && barBox.x >= 652 && barBox.x + barBox.width < 1280 && barBox.y + barBox.height < 800, 'the bar is on the map, with Cancel taken first')
  await page.keyboard.press('Escape')
  check((await bar.count()) === 0 && (await page.locator('.is-picking').count()) === 0, 'Escape stops picking')
  // By the keyboard: up from the first match goes around to the last row.
  await placeField.focus()
  await page.keyboard.press('ArrowUp')
  check((await page.getByRole('option', { selected: true }).innerText()).startsWith('Pick a spot on the map'), 'the arrow keys reach the last row')
  await page.keyboard.press('Enter')
  await bar.waitFor()
  await page.mouse.move(900, 400)
  await page.mouse.down()
  await page.mouse.move(960, 450, { steps: 5 })
  await page.mouse.up()
  check((await page.locator('.startmenu').count()) === 0 && (await bar.count()) === 1, 'a drag while picking moves the map and picks nothing')
  await settled(page)
  const dot = (await mapDots(page)).find((one) => !one.faint)
  const was = page.url()
  const pressed = await page.locator('button.row.is-on').count()
  await page.mouse.click(dot.x, dot.y)
  await page.getByText('Nearest town:').waitFor()
  check(pressed === 0 && (await page.locator('button.row.is-on').count()) === 0 && page.url() === was && (await bar.count()) === 1, 'a click opens the menu of a right-click there, even on a school, which it does not press')
  await shot(page, `spot-pick-${colorScheme}`)
  await page.locator('.startmenu button').click()
  check((await bar.count()) === 0 && page.url() !== was, 'starting from that spot stops picking')
  await page.goto(`${ORIGIN}/?again#major=accounting&from=La+Crosse%2C+WI&at=43.825,-91.225&miles=100`)
  await page.locator('button.row').first().waitFor()

  await page.getByRole('button', { name: 'By admission rate' }).click()
  check((await count(page)) === '$109,000 typical pay where under 30% get in $73,000 where 75% or more get in 532 colleges counted', 'the admission view opens on three figures')
  await page.locator('.scatter svg').waitFor()
  check((await page.locator('.scatter .far, .scatter .dot').count()) === 532, 'with every counted college')
  await shot(page, `rate-${colorScheme}`)
  const chart = await page.locator('.scatter').boundingBox()
  await page.mouse.move(chart.x + 46 + 60, chart.y + 60)
  for (let x = 40; x < 250 && (await page.locator('.tip--chart').count()) === 0; x += 12) await page.mouse.move(chart.x + x, chart.y + 120)
  check((await page.locator('.tip--chart').innerText()).includes('admits'), 'pointing at a college far away names it')
  await page.mouse.move(1270, 790)
  check((await page.locator('.scatter .group-shade').count()) === 2 && (await page.locator('.axis-title').innerText()) === 'Median pay 4 years out', 'every other group is shaded, and the pay axis is named')
  await page.locator('.scatter').focus()
  await page.keyboard.press('ArrowRight')
  const keyed = await page.locator('.tip--chart').innerText()
  await page.keyboard.press('ArrowRight')
  const next = await page.locator('.tip--chart').innerText()
  check(keyed.includes('admits') && next.includes('admits') && keyed !== next && (await page.locator('.scatter [aria-live]').innerText()).includes('admits'), 'the arrow keys go from college to college, and say each one')
  await page.keyboard.press('Escape')
  check((await page.locator('.tip--chart').count()) === 0, 'and Escape lets go')
  await page.locator('.scatter').blur()
  await page.getByRole('button', { name: /^Near/ }).click()

  check((await page.locator('.fields .label').first().innerText()) === 'Bachelor’s major', 'the first field says the pay is for bachelor’s degrees')
  const share = await page.request.get(`${ORIGIN}/share.jpg`)
  check(share.ok() && share.headers()['content-type'] === 'image/jpeg' && (await page.locator('meta[property="og:image"]').getAttribute('content')).endsWith('/share.jpg'), 'the picture a shared link names is served with the page')
  await choose(page, 'Bachelor’s major', 'information sci')
  const options = await page.getByRole('option').locator('b').allInnerTexts()
  check(options.slice(0, 3).join(' | ') === 'Computer science | Information systems | Computer and information sciences and support services, other', 'three majors match a federal name, and come first')
  check(options.length === 9 && (await page.getByRole('option').nth(3).innerText()).includes('Computer and information sciences'), `the other majors of the family the words name follow them: ${options.length} in all`)
  await shot(page, `search-${colorScheme}`)
  await page.keyboard.press('Enter')
  await page.locator('.covers').waitFor()
  check((await page.locator('.covers').innerText()).startsWith('Covers two federal names: Computer Science, and'), 'a combined major says what it covers')
  const major = page.getByRole('combobox', { name: 'Bachelor’s major' })
  await major.click()
  const again = await page.getByRole('option').count()
  check(again < 12 && (await page.getByRole('option').first().innerText()).startsWith('Computer science'), `the field opened again lists what it says and its family, not every major: ${again}`)
  await shot(page, `search-again-${colorScheme}`)
  await page.keyboard.press('Backspace')
  check((await page.getByRole('option').count()) === 61 && (await page.getByRole('option').first().innerText()).startsWith('All majors'), 'and all majors, then every major, when it is cleared')
  await page.keyboard.press('Escape')
  await page.locator('button.row', { hasText: 'UW-La Crosse' }).click()
  check((await page.locator('.tip').innerText()).includes('Filed under Computer and Information Sciences, General'), 'a pressed school says where its figure is filed')
  await settled(page)
  await shot(page, `names-${colorScheme}`)

  await choose(page, 'Bachelor’s major', 'business admin')
  await page.keyboard.press('Enter')
  await choose(page, 'Live or work near', 'rhinel')
  const placeNote = await page.locator('.drop__hint').evaluate((note) => {
    const [box, list] = [note.getBoundingClientRect(), note.closest('.drop').getBoundingClientRect()]
    return { text: note.textContent, inside: box.left >= list.left && box.right <= list.right, line: getComputedStyle(note).borderTopWidth }
  })
  check(placeNote.text === 'Distances are in a straight line.' && placeNote.inside && placeNote.line === '0px', 'the note under the places stays inside their list, with no line over it')
  await page.keyboard.press('Enter')
  await page.locator('.offer').waitFor()
  await settled(page)
  await shot(page, `offer-${colorScheme}`)
  const before = await rows(page)
  await page.locator('.offer .btn').click()
  await page.locator('.offer').waitFor({ state: 'detached' })
  check((await rows(page)) > before, `the offer goes farther: ${before} schools, then ${await rows(page)}`)

  await choose(page, 'Live or work near', '10001')
  await page.keyboard.press('Enter')
  // The list comes back when the pay of the new state has been read.
  await page.locator('.here').waitFor()
  check((await page.getByRole('button', { name: 'Near 10001' }).count()) === 1, 'a ZIP code is a place to start')
  const newYork = await page.locator('.here').innerText()
  check(newYork.includes('Working in New York') && newYork.includes('$66,000') && newYork.includes('About 14% higher') && (await page.locator('.no-work').count()) === 0, 'New York has its own state line: $66,000, 14% above the US')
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
  check((await count(page)) === '13 schools 12 show pay' && (await page.locator('.sumline .chip').innerText()) === 'WI $64k · all states $67k', 'the sheet opens on the count and pay in the state')
  // The map's credits rest on the sheet's top edge and move with it.
  const creditsGap = () =>
    page.evaluate(() => Math.round(document.querySelector('.panel').getBoundingClientRect().top - document.querySelector('.maplibregl-ctrl-bottom-right').getBoundingClientRect().bottom))
  await settled(page)
  check((await creditsGap()) === 0, 'the credits rest on the sheet at its middle height')
  await page.getByRole('button', { name: 'Raise the list' }).press('ArrowDown')
  await page.waitForTimeout(600)
  check((await page.locator('.panel').getAttribute('data-detent')) === 'peek' && (await creditsGap()) === 0, 'lowered, the sheet takes the credits down with it')
  await shot(page, `phone-lowered-${colorScheme}`)
  await page.getByRole('button', { name: 'Raise the list' }).press('ArrowUp')
  await page.waitForTimeout(600)
  check((await page.locator('.panel').getAttribute('data-detent')) === 'half' && (await creditsGap()) === 0, 'raised to the middle, the credits come back up with it')
  await page.locator('.sumline .chip').tap()
  check((await page.locator('.here').innerText()).replace(/\s+/g, ' ').includes('Accounting graduates from any school, ages 24 to 28'), 'the chip opens the line of pay in the state')
  await page.locator('.sumline .chip').tap()
  check((await page.locator('.here').count()) === 0, 'and closes it')
  const first = await page.locator('button.row').first().boundingBox()
  check(first.y + first.height < 844, `the first school is on the first screen: its bottom at ${Math.round(first.y + first.height)} px`)
  check((await page.locator('.maphint').count()) === 0 && (await page.locator('.spread').count()) === 0, 'the tip about the map and the chart of the spread are for wide screens')
  await settled(page)
  const ring = await ringBox(page)
  const sheet = await page.locator('.panel').boundingBox()
  check(ring.y > 76 && ring.y + ring.height < sheet.y && ring.x >= 0 && ring.x + ring.width <= 390, 'the circle is between the header and the sheet')
  check(!(await overflows(page)), 'nothing sticks out')
  check((await page.locator('.maplibregl-compact-show').count()) === 0, 'the credit is closed')
  await pressDot(page, '240268', { tap: true })
  check((await page.locator('.tip').innerText()).includes('admits 82%'), 'pressing a dot says what it is')
  const tip = await page.locator('.tip').boundingBox()
  check(tip.x >= 0 && tip.x + tip.width <= 390 && tip.y + tip.height < sheet.y, 'the label is in view')
  await shot(page, `phone-list-${colorScheme}`)
  await page.getByRole('button', { name: 'Sort and filter' }).tap()
  await page.getByRole('radio', { name: 'Nearest' }).check()
  await page.getByRole('switch', { name: 'Hide schools without pay' }).check()
  check(await page.getByRole('button', { name: 'Show 12 schools' }).isVisible(), 'Filter opens the order and the switch, and says how many schools are left')
  await page.getByLabel('Show for each school').selectOption('net')
  await page.locator('button.row small', { hasText: 'net price' }).first().waitFor()
  check(page.url().includes('last=net') && await page.getByRole('radio', { name: 'Lowest net price' }).isVisible(), 'phone can show and sort by net price')
  await page.getByLabel('Show for each school').selectOption('in_state')
  await shot(page, `phone-filter-${colorScheme}`)
  await page.getByRole('button', { name: 'Show 12 schools' }).tap()
  check((await page.locator('.filters[open]').count()) === 0 && (await rows(page)) === 12 && (await page.locator('button.row').first().innerText()).includes('UW-La Crosse'), 'the order and the switch work')
  await page.getByRole('button', { name: 'Find a school or a state' }).tap()
  check(await page.getByRole('combobox', { name: 'Find a school or a state' }).isVisible(), 'the search button opens the field over the list')
  check(await page.locator('.finder input').evaluate((input) => input === document.activeElement), 'search focuses the field immediately')
  check(await page.locator('.seg--tabs button').evaluateAll((tabs) => tabs.every((tab) => tab.scrollWidth <= tab.clientWidth)), 'both view labels fit')
  await page.getByRole('button', { name: 'Find a school or a state' }).tap()
  check((await page.getByRole('combobox', { name: 'Find a school or a state' }).count()) === 0, 'and closes it')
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
  const before = await page.locator('.summary > span:first-child > span').innerText()
  await page.locator('.startmenu button').tap()
  check((await page.locator('.summary > span:first-child > span').innerText()) !== before && (await page.locator('.startmenu').count()) === 0, 'and it moves the start')
  await page.goto(`${ORIGIN}/?again${LA_CROSSE}`)
  await page.locator('button.row').first().waitFor()
  await settled(page)

  // Picking a spot from the list of places: the dialog closes and the sheet goes down for the map.
  await page.getByRole('button', { name: 'Edit search' }).tap()
  await page.getByRole('combobox', { name: 'Live or work near' }).tap()
  const spotRow = page.locator('.change').getByRole('option', { name: /^Pick a spot on the map/ })
  check((await spotRow.innerText()).replace(/\s+/g, ' ').trim() === 'Pick a spot on the map Or press and hold the map.', 'on a phone the last row under the places names the press and hold')
  await shot(page, `phone-spot-row-${colorScheme}`)
  await spotRow.tap()
  await page.waitForTimeout(500)
  const bar = await page.locator('.pickbar').boundingBox()
  const head = await page.locator('.summary').boundingBox()
  check(
    !(await page.locator('.change').evaluate((dialog) => dialog.open)) &&
      (await page.locator('.panel').getAttribute('data-detent')) === 'peek' &&
      (await page.locator('.pickbar').innerText()).includes('Tap the map to search near that spot.') &&
      bar.y >= head.y + head.height && bar.x >= 0 && bar.x + bar.width <= 390,
    'choosing it closes the dialog, lowers the sheet, and asks for a tap, under the header',
  )
  await shot(page, `phone-pick-${colorScheme}`)
  const was = page.url()
  await page.touchscreen.tap(120, 300)
  await page.getByText('Nearest town:').waitFor()
  await page.locator('.startmenu button').tap()
  check((await page.locator('.pickbar').count()) === 0 && page.url() !== was, 'a tap and the menu move the start, and picking stops')
  await page.goto(`${ORIGIN}/?again${LA_CROSSE}`)
  await page.locator('button.row').first().waitFor()
  await settled(page)

  await page.getByRole('button', { name: 'Admissions' }).tap()
  await page.locator('.scatter svg').waitFor()
  await shot(page, `phone-rate-${colorScheme}`)
  await page.getByRole('button', { name: 'Raise the list' }).tap()
  await page.waitForTimeout(500)
  const covered = await page.evaluate(() => [160, 200, 290, 320].every((y) => document.elementFromPoint(195, y)?.closest('.panel')))
  check(covered, 'the raised sheet covers the map and its labels')
  await shot(page, `phone-rate-up-${colorScheme}`)
  await page.getByRole('button', { name: 'Lower the list' }).tap()
  await page.getByRole('button', { name: 'Nearby' }).tap()

  await page.getByRole('button', { name: 'Edit search' }).tap()
  await shot(page, `phone-change-${colorScheme}`)
  await page.getByRole('combobox', { name: 'Bachelor’s major' }).tap()
  await page.getByRole('combobox', { name: 'Bachelor’s major' }).pressSequentially('information sci')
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

/** No major picked: every school near Madison, with how many of its majors are above the US median. */
async function allMajors(browser, colorScheme) {
  console.log(`all majors, ${colorScheme}`)
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, colorScheme })
  const problems = []
  watch(page, problems)
  await page.goto(`${ORIGIN}/#major=accounting&from=Madison%2C+WI&at=43.0731,-89.4012&miles=100`)
  await page.locator('button.row').first().waitFor()

  // ---- choosing it
  const major = page.getByRole('combobox', { name: 'Bachelor’s major' })
  await major.click()
  check(!(await page.getByRole('option').allInnerTexts()).some((text) => text.startsWith('All majors')), 'a field opened on a major lists that major, not all majors')
  await page.keyboard.press('Backspace')
  check((await page.getByRole('option').first().innerText()).replace(/\s+/g, ' ') === 'All majors Every school, whatever it teaches', 'cleared, the field offers all majors first')
  await shot(page, `all-majors-open-${colorScheme}`)
  await major.pressSequentially('all', { delay: 15 })
  check((await page.getByRole('option').first().innerText()).startsWith('All majors'), 'typing "all" finds it')
  await page.keyboard.press('Enter')
  await page.locator('.rows--count button.row').first().waitFor()
  check(page.url().includes('major=all') && (await major.inputValue()) === 'All majors', 'choosing it names it in the field and in the address')

  // ---- what the list shows
  check((await count(page)) === '37 schools 35 have a major with earnings to compare', `the count is of every school, whatever it teaches: ${await count(page)}`)
  check((await rows(page)) === 37 && (await mapDots(page)).length === 37, 'the list and the map have the same 37 schools')
  check((await page.locator('.tabs').count()) === 0 && (await page.locator('.here').count()) === 0 && (await page.locator('.no-work').count()) === 0 && (await page.locator('.offer').count()) === 0 && (await page.locator('.spread').count()) === 0, 'with no admission view, no state card, no chart of pay and no offer of a longer distance')
  const heads = (await page.locator('.row--head button.head').allInnerTexts()).map((text) => text.replace(/\s+/g, ' ').trim())
  check(heads.join('|') === 'School|Miles|Above US median|Majors|A year Net price', `the columns are the counts and the net price, for a year: ${heads.join(', ')}`)
  const first = page.locator('button.row').first()
  // The net prices are a file of their own, read when the list first needs them.
  await first.locator('.num:last-child', { hasText: '$' }).waitFor()
  check((await first.innerText()).replace(/\s+/g, ' ') === 'UW-Madison <1 52 of 70 97 $16,600', `UW-Madison is first, with 52 of 70 majors above the US median: ${(await first.innerText()).replace(/\s+/g, ' ')}`)
  check((await first.getAttribute('aria-label')) === 'UW-Madison, under 1 mile, 52 of 70 majors above the US median, 97 majors, net price $16,600', 'and says so to a screen reader')
  const aboves = (await page.locator('button.row .pay').allInnerTexts()).map((text) => Number(text.split(' of ')[0]))
  check(aboves.length === 35 && aboves.every((above, i) => i === 0 || above <= aboves[i - 1]), `the most majors above the median come first: ${aboves.slice(0, 5).join(', ')}`)
  check((await page.locator('button.row').last().locator('.dim').first().innerText()) === '–', 'a school with nothing to compare is last, with no count')
  const bar = await first.evaluate((row) => [...row.querySelectorAll('rect')].map((rect) => [rect.getAttribute('class'), Math.round(rect.getBBox().width)].join(' ')))
  check(bar.join('|') === 'count-all 140|count-above 104', `a bar is as long as the majors with earnings, and its dark part is those above: ${bar.join(', ')}`)
  check((await page.locator('.row--head svg text').allTextContents()).map((text) => text.trim()).join('|') === 'Majors with earnings|20|40|60', 'the scale of the bars counts majors')
  const foot = await figureNotes(page)
  check(foot.startsWith('About these figures Above US median: how many of a school’s majors have a higher median pay 4 years out than the US median for the same major.') && foot.includes('This does not show that the school is the reason. Net price: a year after grants'), 'the note says what the count is, and that the school need not be the reason')
  const cut = await page.locator('button.row > .num, .row--head .head').evaluateAll((cells) => cells.filter((cell) => cell.scrollWidth > cell.clientWidth + 1).length)
  check(cut === 0 && !(await overflows(page)), 'every figure fits its column')
  const gaps = await page.locator('.row--head .head').evaluateAll((heads) => heads.slice(1).map((head, i) => head.querySelector('span:last-child').getBoundingClientRect().left - heads[i].querySelector('span:last-child').getBoundingClientRect().right))
  check(gaps.slice(1).every((gap) => gap >= 6), `and the names of the columns do not touch: ${gaps.map((gap) => gap.toFixed(0)).join(', ')} pixels`)

  // ---- the map and its key
  await settled(page)
  check((await page.locator('.paykey--map').innerText()).replace(/\s+/g, ' ') === 'Schools within 100 miles of Madison Has majors to compare None to compare', 'the key over the map has no pay ranges')
  check((await mapDots(page)).filter((dot) => dot.kind === 'plain').length === 35 && (await mapDots(page)).filter((dot) => dot.kind === 'none').length === 2 && !(await mapDots(page)).some((dot) => dot.kind.startsWith('pay-')), 'the dots are plain: 35 with majors to compare and 2 small ones without')
  await shot(page, `all-majors-${colorScheme}`)
  await pressDot(page, '240444')
  const tip = (await page.locator('.map .tip').innerText()).split('\n')
  check(tip.join(' / ') === 'UW-Madison · admits 45% / 52 of 70 majors above the US median', `a pressed school says its count in place of pay: ${tip.join(' / ')}`)
  check((await page.locator('button.row.is-on b').innerText()) === 'UW-Madison' && (await page.locator('.row__more').innerText()) === 'All 97 majors here', 'and its row has a button to its page')
  await page.locator('.row__more').click()
  check((await page.getByRole('button', { name: 'Back to All majors near Madison' }).count()) === 1 && (await page.getByTestId('above').innerText()).replace(/\s+/g, ' ').startsWith('52 of 70 majors here'), 'the page of the school says the same count, and goes back to all majors')
  check((await page.locator('.paykey--map').count()) === 0, 'with no key over the map, where one dot needs none')
  await page.locator('.back button').click()
  await page.locator('.rows--count button.row').first().waitFor()
  await page.locator('button.row.is-on').click()

  // ---- order, the last column and hiding
  await page.getByRole('button', { name: 'Majors', exact: true }).click()
  const taught = (await page.locator('button.row > .num:nth-child(5)').allInnerTexts()).map(Number)
  check(page.url().includes('sort=majors-down') && taught.every((n, i) => i === 0 || n <= taught[i - 1]), `pressing Majors puts the school with the most first: ${taught.slice(0, 3).join(', ')}`)
  await page.getByRole('button', { name: 'Change what this column shows' }).click()
  const choices = await page.getByRole('menuitemradio').allInnerTexts()
  check(choices.join('|') === 'Net price, a year|Debt, all majors, whole degree|Tuition, in state, a year|Tuition, out of state, a year' && (await page.getByRole('menuitemradio', { checked: true }).innerText()) === 'Net price, a year', `the last column offers the four figures of a whole school: ${choices.join(', ')}`)
  await page.getByRole('menuitemradio', { name: 'Debt, all majors' }).click()
  const debts = await page.locator('button.row > .num:last-child').allInnerTexts()
  // "Whole degree" over the last column stays over it: it does not reach the column of majors.
  const over = await page.evaluate(() => {
    const range = document.createRange()
    range.selectNodeContents(document.querySelector('.head-last .head__top'))
    const [text, column, line] = [range.getBoundingClientRect(), document.querySelector('button.row > .num:last-child').getBoundingClientRect(), document.querySelector('.head-last .head').getBoundingClientRect()]
    return { left: Math.round(column.left - text.left), right: Math.round(text.right - column.right), gap: Math.round(line.top - text.bottom) }
  })
  check(over.left <= 0 && over.right <= 0 && over.gap >= -1 && over.gap <= 2, `its upper line stays over its own column, on top of the name: ${JSON.stringify(over)}`)
  check(page.url().includes('last=debt_all') && debts.every((text) => /^\$[\d,]+00$|^–$/.test(text)) && (await figureNotes(page)).includes('Debt, for the whole degree: median federal loans of all the school’s graduates') && (await page.locator('.head-last .head').innerText()).replace(/\s+/g, ' ') === 'Whole degree Debt, all majors', `choosing the debt of all graduates shows it: ${debts.slice(0, 3).join(', ')}`)
  await page.getByRole('checkbox', { name: 'Hide schools with nothing to compare' }).check()
  check((await rows(page)) === 35 && (await mapDots(page)).length === 35 && !(await page.locator('.paykey--map').innerText()).includes('None to compare'), 'the check box hides the two schools with nothing to compare, in the list, on the map and in the key')
  check((await count(page)) === '37 schools 35 have a major with earnings to compare', 'the count still says how many schools there are')

  // ---- the list as a file, and the field over the list
  const [saved] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download CSV' }).click()])
  const file = (await readFile(await saved.path(), 'utf8')).trimEnd().split('\n')
  check(saved.suggestedFilename() === 'gradvane-all-majors-100-miles-from-madison-wi.csv', `the file is named after the list: ${saved.suggestedFilename()}`)
  check(file[0] === 'school,state,miles,majors_above_us_median,majors_compared,majors,median_debt_all_majors,unitid,source' && file.length === 36, `it has the counts and the ${file.length - 1} schools listed`)
  await choose(page, 'Find a school or a state', 'beloit')
  check((await page.getByRole('option').first().innerText()).includes('3 of 7 majors above the US median'), 'the field over the list finds a school with its count')
  await page.keyboard.press('Escape')

  // ---- a link, and a major again
  await page.goto(`${ORIGIN}/?rate#major=all&from=Madison%2C+WI&at=43.0731,-89.4012&miles=100&view=rate&sort=year4-up&last=debt`)
  await page.locator('.rows--count button.row').first().waitFor()
  check((await page.locator('.scatter').count()) === 0 && (await page.locator('button.row b').first().innerText()) === 'UW-Madison' && (await page.getByRole('button', { name: /^Net price/ }).count()) === 1, 'a link with what only a major has opens the list, most majors above first, with the net price')
  await choose(page, 'Bachelor’s major', 'nursing')
  await page.getByRole('option').first().click()
  await page.locator('.rows:not(.rows--count) button.row').first().waitFor()
  check(page.url().includes('major=nursing') && (await page.locator('.tabs').count()) === 1 && (await page.locator('.spread').count()) === 1 && (await mapDots(page)).some((dot) => dot.kind.startsWith('pay-')) && (await page.locator('.paykey--map').innerText()).startsWith('Median pay'), 'picking a major brings back its pay, the two views and the key of pay')
  check(!(await overflows(page)), 'nothing sticks out')

  // ---- the whole US
  await page.goto(`${ORIGIN}/?us#major=all`)
  await page.locator('.rows--count button.row').first().waitFor()
  check((await count(page)) === '2,142 schools 1,755 have a major with earnings to compare' && (await rows(page)) === 1755, `the whole US lists the schools with something to compare: ${await count(page)}`)
  check((await page.locator('.paykey--map').innerText()).startsWith('Schools in the whole US') && /^[A-Z]{2}$/.test(await page.locator('button.row > .num').first().innerText()), 'with states in place of miles')
  await settled(page)
  check(!(await overflows(page)), 'nothing sticks out there')
  await shot(page, `all-majors-whole-${colorScheme}`)
  await choose(page, 'Find a school or a state', 'wyoming')
  check((await page.getByRole('option').first().innerText()).replace(/\s+/g, ' ') === 'Wyoming 3 schools', 'a state says how many schools it has')
  await page.getByRole('option').first().click()
  check((await count(page)) === '3 schools 1 has a major with earnings to compare' && (await rows(page)) === 1, `and narrows the list: ${await count(page)}`)
  check(problems.length === 0, `no errors${problems.length ? `: ${[...new Set(problems)].join('; ')}` : ''}`)
  await page.close()

  // ---- a phone
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, colorScheme })
  const phone = await context.newPage()
  watch(phone, problems)
  await phone.goto(`${ORIGIN}/#major=all&from=Madison%2C+WI&at=43.0731,-89.4012&miles=100`)
  await phone.locator('.rows--count button.row').first().waitFor()
  check((await phone.locator('.summary').innerText()).replace(/\s+/g, ' ').startsWith('All majors Near Madison, WI · 100 miles'), 'on a phone, the header says all majors')
  check((await count(phone)) === '37 schools 35 have majors to compare', 'the sheet counts the schools')
  await phone.getByRole('button', { name: 'Raise the list' }).press('ArrowDown')
  await phone.locator('.paykey').waitFor()
  check((await phone.locator('.paykey').innerText()).includes('Has majors to compare'), 'lowered, the sheet shows the key')
  await phone.getByRole('button', { name: 'Raise the list' }).press('ArrowUp')
  await phone.locator('button.row small', { hasText: '$' }).first().waitFor()
  check((await phone.locator('button.row').first().innerText()).replace(/\s+/g, ' ') === 'UW-Madison <1 mile · net price $16,600 52 of 70', 'a row says the count, with the net price under the name')
  await phone.getByRole('button', { name: 'Sort and filter' }).tap()
  const offered = await phone.locator('.filters fieldset label').allInnerTexts()
  check(offered.join('|') === 'Most above the US median|Fewest above the US median|Nearest|Farthest|Name, A to Z|Lowest net price' && (await phone.getByRole('switch', { name: 'Hide schools with nothing to compare' }).count()) === 1, `Filter offers the orders of this list: ${offered.join(', ')}`)
  await phone.keyboard.press('Escape')
  await phone.locator('.filters[open]').waitFor({ state: 'detached' })
  await settled(phone)
  check(!(await overflows(phone)), 'nothing sticks out on a phone')
  await phone.getByRole('button', { name: 'Raise the list' }).tap()
  await phone.waitForTimeout(600)
  await shot(phone, `all-majors-phone-${colorScheme}`)
  check(problems.length === 0, `no errors on a phone${problems.length ? `: ${[...new Set(problems)].join('; ')}` : ''}`)
  await context.close()
}

async function wholeUS(browser, colorScheme) {
  console.log(`the whole US, ${colorScheme}`)
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, colorScheme })
  const problems = []
  watch(page, problems)
  await page.goto(ORIGIN)
  await page.locator('button.row').first().waitFor()
  check((await count(page)) === '948 schools teach it 666 show pay About 54,500 graduates with federal aid', 'the page opens on every school in the US')
  check((await rows(page)) === 666 && (await mapDots(page)).length === 666, 'the list and the map leave out the schools without pay')
  check((await mapDots(page)).every((dot) => dot.dx === 0 && dot.dy === 0), 'zoomed out to the whole US, every dot is on its school, none out at sea')
  check((await page.locator('.say--across').innerText()).startsWith('8 of 10 schools have a median between $58,000 and $96,000.'), 'it says where 8 of 10 schools are')
  // The bars are drawn once the chart's width is measured.
  await page.locator('.spread rect.spread__bar').first().waitFor()
  check((await page.locator('.spread h2').innerText()) === 'How 666 US schools spread' && (await page.locator('.spread .ksw--dot').count()) === 0 && (await page.locator('.spread__dot').count()) === 0 && (await page.locator('.spread rect.spread__bar').count()) > 15, 'the chart has bars only, with every school listed')
  check((await page.locator('.paykey--map').innerText()).includes('27 more are outside the 48 states.'), 'the key counts the schools off the map, in one line')
  check((await ringBox(page)) === null && (await page.locator('.here').count()) === 0, 'with no circle and no state card')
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
  check((await page.locator('.row__more').innerText()) === 'All 97 majors here', 'its row has a button to its page')
  await settled(page)
  await shot(page, `whole-picked-${colorScheme}`)

  await page.locator('.row__more').click()
  await page.locator('.rows--page button.row').first().waitFor()
  check((await page.locator('.page__name h2').innerText()) === 'UW-Madison', 'the page names the school')
  check(/^\d+ of 70 majors here pay more than the US median/.test((await page.getByTestId('above').innerText()).replace(/\s+/g, ' ')), 'and compares its majors with the US')
  check((await rows(page)) === 70 && (await page.locator('.rows--page .across').count()) > 50, 'the 70 majors with pay, with where 8 of 10 schools are')
  const head = (await page.locator('.rows--page .row--head').innerText()).replace(/\s+/g, ' ')
  const counts = await page.locator('.rows--page button.row .num:nth-last-child(2)').allInnerTexts()
  check(head.includes('Graduates US median') && counts.length === 70 && counts.every((text) => /^[\d,]+$/.test(text)), 'each major says how many graduates its pay is for')
  const cut = await page.locator('.rows--page button.row').evaluateAll((all) => all.filter((row) => [...row.children].some((cell) => cell.scrollWidth > cell.clientWidth + 1 && !cell.classList.contains('row__name'))).length)
  check(cut === 0 && !(await overflows(page)) && (await page.locator('.campuses').count()) === 0, 'the column fits, and a school with figures of its own names no campuses')
  check((await figureNotes(page)).includes('Graduates: about how many people the pay 4 years out is for.'), 'the notes say what the column counts')
  check((await figureNotes(page)).includes('Graduates who paid without a federal grant or loan are not counted.'), 'and whom the pay leaves out')
  check(/^Pay counts graduates who had a federal grant or loan: at least \d+% of students here\.$/.test(await page.locator('.aidline').innerText()), 'the page says how many of its students the pay could count')
  // ---- what a year costs
  const cost = page.locator('.costs')
  check((await cost.locator('.stats').innerText()).replace(/\s+/g, ' ') === '$12,166 Tuition, in state $44,191 Tuition, out of state $16,600 Net price, after grants $18,400 Borrowed, whole degree', 'the page says both tuitions, the net price and what graduates borrowed')
  check(!(await cost.locator('.bands').isVisible()) && !(await cost.getByText('Tuition and fees before aid.').isVisible()), 'who each is for and the net price by family income stay behind Details')
  await settled(page)
  await shot(page, `page-${colorScheme}`)
  await cost.getByRole('button', { name: 'Details' }).click()
  const bands = (await cost.locator('.bands b').allInnerTexts()).join(' ')
  check(bands === '$3,400 $3,800 $6,000 $15,800 $28,200' && (await cost.innerText()).includes('($29,943 before grants)'), `Details opens the net price for five bands of family income: ${bands}`)
  check((await cost.innerText()).includes('Tuition and fees before aid. Net price is after grants, for in-state students with federal aid.') && (await cost.innerText()).includes('Graduates who took federal loans borrowed a median of $18,400 over the whole degree.'), 'and who each figure is for')
  check((await cost.innerText()).includes('It leaves out private loans, loans parents took, loans from an earlier school and interest. Graduates who did not borrow are not counted.'), 'and what debt counts and leaves out')
  const bars = await cost.locator('.bands i').evaluateAll((all) => all.map((bar) => bar.getBoundingClientRect().width))
  check(bars.every((width, i) => width > 0 && (i === 0 || width >= bars[i - 1])) && !(await overflows(page)), 'each with a bar as long as its price')
  await shot(page, `cost-${colorScheme}`)
  await cost.getByRole('button', { name: 'Hide details' }).click()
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
  check((await count(page)) === '26 schools teach it 19 show pay About 1,100 graduates with federal aid' && (await rows(page)) === 19, 'a state narrows the list')
  check((await mapDots(page)).filter((dot) => dot.faint).length === 666 - 19, 'and the other schools are faint on the map')
  await settled(page)
  await shot(page, `whole-state-${colorScheme}`)
  await page.getByRole('button', { name: 'Clear: show every school' }).click()
  check((await rows(page)) === 666, 'clearing it shows every school again')

  await choose(page, 'Live or work near', 'madison, w')
  await page.keyboard.press('Enter')
  check(/^25 schools teach it 15 show pay About [\d,]+ graduates with federal aid$/.test(await count(page)) && (await rows(page)) === 25, `a place narrows the list to 100 miles, schools without pay shown: ${await count(page)}`)
  check((await ringBox(page)) !== null && (await page.locator('.here').count()) === 1 && (await page.getByRole('button', { name: 'Near Madison' }).count()) === 1, 'with the circle and the state card')
  await page.getByRole('slider').fill('325')
  check((await rows(page)) === 666 && (await ringBox(page)) === null && (await page.locator('.distance').innerText()).includes('Whole US'), 'the last stop of the slider is the whole US')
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
  await page.getByRole('button', { name: /^Back to Accounting/ }).click()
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
  check((await phone.locator('.summary > span:first-child > span').innerText()) === 'Whole US', 'on a phone, the header says the whole US')
  check(await phone.locator('.summary').getByRole('button', { name: 'Add a town' }).isVisible(), 'the header offers to add a town')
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
    await page.locator('[data-testid="count"]').waitFor()
    await settled(page)
    await shot(page, `rare-${major}-${view}${name}`)
  }
  await open('elementary-and-secondary-education', 'rate')
  check((await page.locator('.typical-pay').count()) === 2, 'a smaller major has two groups')
  await open('medical-imaging-and-therapy', 'rate')
  check((await count(page)).startsWith('Too few') && (await page.locator('.typical-pay').count()) === 0, 'a small one has dots and no typical figure')
  await open('history', 'near')
  check((await page.locator('.no-work').innerText()) === 'Too few history graduates in the Census sample to show pay in Wisconsin.', 'a Wisconsin major without a state figure says why')
  await open('accounting', 'near', 'from=Anchorage%2C+AK&at=61.22,-149.86', '-alaska')
  check((await page.locator('.no-work').innerText()) === 'Too few accounting graduates in the Census sample to show pay in Alaska.', 'a state with too few people in the sample says why')
  await open('accounting', 'near', 'from=San+Juan%2C+PR&at=18.47,-66.11', '-puerto-rico')
  check((await page.locator('.no-work').innerText()) === 'No pay for working in Puerto Rico yet.' && (await page.locator('.here').count()) === 0, 'a territory has no state card, and the line says so')
  await open('data-science-and-analytics', 'near')
  check((await count(page)).endsWith(' 0 show pay') && (await page.locator('.offer').count()) === 0, 'a major without pay lists its schools')
  await open('data-science-and-analytics', 'rate')
  check((await count(page)).startsWith('No college'), 'and says so in the admission view')
  check(problems.length === 0, `no errors${problems.length ? `: ${[...new Set(problems)].join('; ')}` : ''}`)
  await page.close()
}

async function comparison(browser) {
  console.log('school comparison')
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })
  const problems = []
  watch(page, problems)
  await page.goto(ORIGIN + '/' + LA_CROSSE)
  const list = page.locator('button.row[data-row]')
  await list.first().waitFor()
  for (const index of [0, 1, 2, 3]) {
    await list.nth(index).click()
    await page.getByRole('button', { name: 'Add to compare' }).click()
  }
  await list.nth(4).click()
  check(await page.getByRole('button', { name: 'Compare limit reached' }).isDisabled(), 'the list limits comparisons to four schools')
  await page.getByRole('button', { name: 'Compare (4)' }).click()
  const table = page.locator('.comparison')
  await table.getByText('Net price per year').waitFor()
  await page.waitForFunction(() => !document.querySelector('.comparison').textContent.includes('Loading…'))
  const pay = await table.locator('tbody tr').first().locator('td').allInnerTexts()
  check(pay.join('|') === '$90,000|$83,000|$78,000|$75,000', 'the comparison shows each median in selection order')
  check((await table.innerText()).includes('+$14,000') && (await table.innerText()).includes('−$1,000'), 'differences use the same rounded figures as the list')
  const link = page.url()
  await shot(page, 'compare')
  await table.getByRole('button', { name: 'Remove UW-Eau Claire' }).click()
  check((await table.locator('thead th').count()) === 4, 'one school can be removed from the comparison')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Compare (3)' }).waitFor()
  check(!page.url().includes('table=open') && page.url().includes('compare='), 'closing keeps the chosen schools')
  await page.getByRole('button', { name: 'Clear comparison' }).click()
  check(!page.url().includes('compare='), 'clear removes them from the link')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(link.replace('/#', '/?shared#'))
  await table.getByText('Net price per year').waitFor()
  await page.waitForFunction(() => !document.querySelector('.comparison').textContent.includes('Loading…'))
  check((await table.locator('thead th').count()) === 5 && await table.evaluate((box) => box.scrollWidth === box.clientWidth), 'a phone opens the shared comparison with all four schools')
  await shot(page, 'compare-phone')
  await table.getByRole('button', { name: 'Back to list' }).click()
  await page.goto(ORIGIN + '/?missing#major=accounting&compare=131496,240444&table=open')
  await table.getByText('Median pay, 1 year').waitFor()
  check((await table.locator('tr', { hasText: 'Median pay, 1 year' }).locator('td').first().innerText()) === '—', 'missing earnings are not zero')
  check(problems.length === 0, `no errors${problems.length ? `: ${[...new Set(problems)].join('; ')}` : ''}`)
  await page.close()
}

/** Switching between list, map, school and shared links should preserve the same results. */
async function navigation(browser) {
  console.log('search, navigation and recovery')
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })
  const list = page.locator('button.row[data-row]')
  const first = list.first()
  await page.goto(ORIGIN)
  await first.waitFor()
  const divider = page.getByRole('separator', { name: 'Results panel width' })
  await divider.press('ArrowRight')
  check((await page.locator('.panel').boundingBox()).width === 660, 'the divider responds to arrow keys')
  await page.mouse.move(660, 400)
  await page.mouse.down()
  await page.mouse.move(760, 400, { steps: 5 })
  await page.mouse.up()
  check((await page.locator('.panel').boundingBox()).width === 760, 'dragging widens the results')
  await divider.press('Enter')
  check((await page.locator('.panel').boundingBox()).width === 640, 'Enter restores automatic width')
  await choose(page, 'Find a school or a state', 'wiscon')
  await page.keyboard.press('Enter')
  check(page.url().includes('state=WI'), 'the address includes the state filter')
  await page.reload()
  await first.waitFor()
  check((await rows(page)) === 19 && (await page.locator('.finder input').inputValue()) === 'Wisconsin', 'the same 19 schools survive a reload')
  await settled(page)
  const dots = (await mapDots(page)).filter((dot) => !dot.faint)
  check(dots.length === 19 && dots.every(({ x, y }) => x > 640 && x < 1280 && y > 65 && y < 800), 'the map frames the filtered schools')
  await page.locator('.paykey__range').last().click()
  const filtered = await rows(page)
  check(filtered > 0 && filtered < 19 && page.url().includes('pay=1'), 'selecting a pay range narrows the state list')
  await page.reload()
  await first.waitFor()
  await settled(page)
  const active = (await mapDots(page)).filter((dot) => !dot.faint)
  check((await rows(page)) === filtered && active.length === filtered && active.every((dot) => dot.kind === 'pay-1'), 'filtered rows and dots agree after reload')
  await page.getByRole('button', { name: 'Clear pay range' }).click()
  check((await rows(page)) === 19 && !page.url().includes('pay='), 'clearing pay preserves the state filter')
  await page.getByRole('button', { name: 'Clear: show every school' }).click()
  check(!page.url().includes('state='), 'clearing the state also clears its address')
  await list.nth(300).click()
  const selected = page.locator('button.row.is-on')
  const school = await selected.getAttribute('data-row')
  const scroll = () => page.locator('.rows').evaluate((box) => box.scrollTop)
  const before = await scroll()
  await page.locator('.row__more').click()
  await page.locator('.rows--page').waitFor()
  await page.goBack()
  await selected.waitFor()
  check(before > 0 && Math.abs((await scroll()) - before) < 2 && await selected.evaluate((row) => row === document.activeElement), 'browser Back restores list position and keyboard focus')
  await page.goForward()
  await page.locator('.rows--page').waitFor()
  check(page.url().includes('school=' + school), 'Forward reopens the same school')
  await page.locator('.back button').click()
  await selected.waitFor()
  check(Math.abs((await scroll()) - before) < 2, 'the school’s own back button also restores position')
  await page.setViewportSize({ width: 1000, height: 640 })
  await settled(page)
  const fits = () => page.evaluate(() => {
    const map = document.querySelector('.map').__map
    const edge = document.querySelector('.panel').getBoundingClientRect().right
    return map.project([-124.8, 49.4]).x > edge && map.project([-66.9, 24.5]).x < innerWidth
  })
  check(await fits(), 'both coasts fit after narrowing the window')
  check(await page.getByRole('button', { name: 'Show the chart' }).isVisible(), 'a short screen leaves room for more results')
  await page.locator('.maplibregl-ctrl-zoom-in').click()
  await settled(page)
  await page.getByRole('button', { name: 'Reset map view' }).click()
  check(await fits(), 'reset brings both coasts back')
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(ORIGIN + '/?radius' + LA_CROSSE.replace('miles=100', 'miles=25'))
  await first.waitFor()
  await choose(page, 'Find a school or a state', 'califor')
  await page.keyboard.press('Enter')
  check((await rows(page)) === 0 && (await page.locator('.offer').count()) === 0, 'no longer distance is offered for schools in another state')
  await page.getByRole('button', { name: 'Clear: show every school' }).click()
  await page.getByRole('slider').fill('325')
  check((await first.locator(':scope > .num').first().innerText()) === 'DC', 'the nationwide State column contains states after choosing a place')
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download CSV' }).click()])
  check(!(await readFile(await file.path(), 'utf8')).split('\n')[0].includes('miles'), 'nationwide CSV omits distance')
  await page.getByRole('slider').fill('100')
  check((await rows(page)) === 13, 'the original place is available when the distance shrinks again')
  await page.route('**/data/costs.json', (route) => route.abort())
  await page.getByRole('button', { name: 'Change what this column shows' }).click()
  await page.getByRole('menuitemradio', { name: 'Net price' }).click()
  await page.getByRole('alert').waitFor()
  check((await page.getByRole('button', { name: 'Download CSV' }).count()) === 0 && (await rows(page)) === 13, 'a failed cost file stops incomplete exports while keeping schools visible')
  await page.unroute('**/data/costs.json')
  await page.getByRole('button', { name: 'Try again' }).click()
  await page.getByRole('button', { name: 'Download CSV' }).waitFor()
  check((await first.locator(':scope > .num').last().innerText()).startsWith('$'), 'retry restores costs and CSV')
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }))
  await page.getByRole('button', { name: 'Copy link' }).click()
  check((await page.getByRole('dialog').getByRole('textbox').inputValue()) === page.url(), 'when the clipboard is unavailable the link can be copied manually')
  await page.close()

  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' })
  await phone.goto(ORIGIN)
  await phone.locator('button.row').first().waitFor()
  await phone.locator('.summary__major').tap()
  check(await phone.getByRole('combobox', { name: 'Bachelor’s major' }).evaluate((field) => document.activeElement === field), 'the major opens directly from the phone header')
  await phone.getByRole('button', { name: 'Close' }).tap()
  await phone.getByRole('button', { name: 'Add a town' }).tap()
  check(await phone.getByRole('combobox', { name: 'Live or work near' }).evaluate((field) => document.activeElement === field), 'Add a town opens the place field')
  await phone.getByRole('button', { name: 'Close' }).tap()
  await phone.getByRole('button', { name: 'Sort and filter' }).tap()
  await phone.getByLabel('Median pay after 4 years').selectOption('1')
  await phone.locator('.filters .btn--primary').tap()
  const countShown = await rows(phone)
  check(countShown > 0 && countShown < 666 && phone.url().includes('pay=1'), 'the phone filters by pay')
  const share = phone.getByRole('button', { name: 'Share, theme and information' })
  await share.tap()
  const [csv] = await Promise.all([phone.waitForEvent('download'), phone.getByRole('menuitem', { name: 'Download CSV' }).tap()])
  check((await readFile(await csv.path(), 'utf8')).trim().split('\n').length === countShown + 1, 'the phone menu downloads the filtered list')
  await phone.locator('button.row').first().tap()
  await phone.locator('.row__more').tap()
  await phone.locator('.rows--page').waitFor()
  await share.tap()
  const [majors] = await Promise.all([phone.waitForEvent('download'), phone.getByRole('menuitem', { name: 'Download CSV' }).tap()])
  check(majors.suggestedFilename().endsWith('-majors.csv'), 'the menu on a school page saves its majors')
  await phone.setViewportSize({ width: 320, height: 640 })
  await phone.goto(ORIGIN + '/?narrow#major=all&last=tuition_out')
  await phone.locator('button.row small', { hasText: 'out-of-state tuition' }).first().waitFor()
  const fitsNames = await phone.locator('button.row .row__name').evaluateAll((names) =>
    names.every((name) => name.scrollWidth <= name.clientWidth + 1 && name.offsetHeight <= name.parentElement.offsetHeight))
  check(fitsNames, 'even the longest cost and campus labels stay inside the name column at 320px')
  await phone.close()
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

/** The campuses a school's figures cover, the family of a major, and the pages about the app. */
async function notes(browser, colorScheme) {
  console.log(`notes and credits, ${colorScheme}`)
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, colorScheme })
  const problems = []
  watch(page, problems)

  // ---- a school that shares its figures
  await page.goto(`${ORIGIN}/#major=accounting&view=school&school=240392`)
  await page.locator('.rows--page').waitFor()
  const campuses = (await page.locator('.campuses').innerText()).replace(/\s+/g, ' ')
  check(campuses.startsWith('Pay here is for 12 campuses together, in 8 states. Madison (this one), Brookfield and Kenosha in Wisconsin. Akron, Atlanta,') && campuses.endsWith('Tampa in other states.'), 'a school that shares its figures names the campuses')
  check(!(await overflows(page)), 'and nothing sticks out')
  await settled(page)
  await shot(page, `campuses-${colorScheme}`)
  await page.goto(`${ORIGIN}/?two#major=accounting&view=school&school=240453`)
  await page.locator('.campuses').waitFor()
  check((await page.locator('.campuses').innerText()) === 'Pay here is for 2 campuses together, all in Wisconsin. UW-Milwaukee (this one) and UW-Milwaukee Flex.', 'two campuses in one state are named too')

  // ---- the pages about the app, from a school's page and back to it
  await openPage(page, 'About')
  check((await page.locator('.page__name h2').innerText()) === 'About Gradvane' && page.url().includes('view=about'), 'About opens in the panel, and the address names it')
  check((await page.getByRole('button', { name: 'Back to UW-Milwaukee' }).count()) === 1 && (await mapDots(page)).length === 1, 'the map stays on the school behind it')
  check((await page.locator('.words').innerText()).includes('It does not rank colleges.') && !(await overflows(page)), 'it says what the figures are and are not')
  check((await page.locator('.words').innerText()).includes('Tuition and net price are for one year. Debt is for the whole degree: what a graduate who took federal student loans borrowed at that school.'), 'and which are for one year and which for the whole degree')
  const fits = () => page.locator('.panel__scroll').evaluate((box) => box.scrollHeight <= box.clientHeight + 1)
  check(await fits(), 'About fits the panel without scrolling')
  await shot(page, `about-${colorScheme}`)
  await openPage(page, 'Data')
  const sources = await page.locator('.source b').allInnerTexts()
  check(sources.length === 5 && sources[0] === 'College Scorecard' && sources.at(-1) === 'The map', `Data lists the ${sources.length} sources`)
  check((await page.locator('.source small').allInnerTexts()).every((terms) => terms.startsWith('Terms: ')) && (await page.locator('.words').innerText()).includes('MIT License'), 'each with its terms, and the license of the code')
  check(!(await overflows(page)), 'nothing sticks out of Data')
  await shot(page, `data-${colorScheme}`)

  // ---- the whole tables as files
  await page.locator('.dl').first().waitFor()
  const tables = await page.locator('.dl > b').allInnerTexts()
  check(tables.join('|') === 'Colleges|Majors|Pay by college and major|Pay by state and field|Price levels|Cost and debt by college', `Data offers the ${tables.length} whole tables`)
  const words = (await page.locator('.words').innerText()).replace(/\s+/g, ' ')
  const parts = (await page.locator('.words h3').allTextContents()).join('|')
  check(words.includes('Every college and major, not only the ones listed.') && parts === 'Download|Sources', `over the sources, and says they hold every college and major: ${parts}`)
  check((await page.locator('.dl').first().innerText()).replace(/\s+/g, ' ') === 'Colleges CSV 0.2 MB One row per college · 2,142 rows Columns', 'each says what a row is, how many rows it has and how large the file is')
  const csvLinks = await page.locator('.dl__get a').evaluateAll((all) => all.map((link) => [link.getAttribute('href'), link.hasAttribute('download'), link.textContent]))
  check(csvLinks.length === 6 && csvLinks.every(([href, saves, text]) => /^\.?\/?downloads\/\d{4}-\d{2}-\d{2}\/[a-z_]+\.csv$/.test(href) && saves && text === 'CSV'), `each has one link, to a CSV file of its release: ${csvLinks[0][0]}`)
  const fetched = await page.evaluate(async (href) => {
    const response = await fetch(href)
    return [response.status, (await response.text()).split('\n', 2)]
  }, csvLinks[2][0])
  check(fetched[0] === 200 && fetched[1][0].startsWith('unitid,major_id,cip4,median_1yr,median_4yr') && /^\d{6},/.test(fetched[1][1]), 'the file is there, with its columns in the first line')
  check((await page.locator('.cols:visible').count()) === 0, 'the columns stay behind their button')
  await page.locator('.dl', { hasText: 'Pay by college and major' }).getByRole('button', { name: 'Columns' }).click()
  const meanings = (await page.locator('.cols:visible').innerText()).replace(/\s+/g, ' ')
  check((await page.locator('.cols:visible').count()) === 1 && meanings.includes('earnings_note Why the 4-year figure is empty') && meanings.startsWith('unitid The college'), 'Columns opens what each column means, in place')
  const note = (await page.locator('p.dlnote').innerText()).replace(/\s+/g, ' ')
  check(note === 'Release of December 9, 2026. Free to use with credit to the sources below. A figure a source holds back is an empty cell with its reason. To check that a file you saved is complete and unchanged, compare its fingerprint. File fingerprints (SHA-256)', `the note names the release and says what a fingerprint is for: ${note.slice(0, 28)}`)
  check(!(await overflows(page)), 'nothing sticks out of Data with the columns open')
  await page.locator('.dl').first().scrollIntoViewIfNeeded()
  await shot(page, `download-${colorScheme}`)
  await openPage(page, 'Credits')
  const credits = (await page.locator('.words').innerText()).replace(/\s+/g, ' ')
  check(credits.includes('“Can Your College Affect Your Income?”, a New York Times video by Arfa Momin, Nour Idriss, Rafaela Balster and Edward Vega (October 8, 2026).'), 'Credits names what the app was inspired by')
  check(credits.includes('It is not affiliated with or endorsed by The New York Times.') && credits.includes('Dell Precision 3460') && credits.includes('MacBook Pro'), 'says it is independent, and names the two computers')
  check((await page.locator('.words a').evaluateAll((links) => links.every((link) => link.target === '_blank' && link.rel === 'noreferrer' && link.href.startsWith('https://')))) && (await fits()), 'its links open in a new tab, and it fits the panel')
  await shot(page, `credits-${colorScheme}`)
  await page.locator('.words').getByRole('button', { name: 'Data page' }).click()
  check((await page.locator('.page__name h2').innerText()) === 'Data', 'Credits links to Data')
  await page.locator('.back button').click()
  await page.locator('.rows--page').waitFor()
  check((await page.locator('.page__name h2').innerText()) === 'UW-Milwaukee' && page.url().includes('view=school'), 'Back returns to the school')

  // ---- from the list and back, and a link straight to a page
  await page.goto(`${ORIGIN}/?list${LA_CROSSE}`)
  await page.locator('button.row').first().waitFor()
  await page.getByRole('button', { name: 'About, data and credits' }).click()
  const pages = await page.getByRole('menuitem').allInnerTexts()
  await page.keyboard.press('Escape')
  check(pages.join('|') === 'About|Data|Credits' && (await page.getByRole('menu').count()) === 0, 'the menu in the heading opens the three pages')
  await openPage(page, 'Credits')
  check((await page.getByRole('button', { name: 'Back to Accounting near La Crosse' }).count()) === 1 && (await mapDots(page)).length === 13, 'from the list, the map keeps its schools')
  await page.locator('.back button').click()
  await page.locator('button.row').first().waitFor()
  check((await rows(page)) === 13 && !page.url().includes('view='), 'and Back returns to the list')
  await page.getByRole('button', { name: 'By admission rate' }).click()
  await openPage(page, 'About')
  await page.locator('.back button').click()
  await page.locator('.scatter svg').waitFor()
  check(page.url().includes('view=rate'), 'or to the admission view')
  await page.goto(`${ORIGIN}/?straight#major=music&view=data`)
  await page.locator('.source').first().waitFor()
  // The link back names the major once the list of majors is read.
  await page.locator('.back', { hasText: 'Music' }).waitFor()
  check((await page.locator('.back').innerText()) === 'Music, whole US', 'a link opens a page about the app by itself')

  // ---- the family of a major
  await page.locator('.back button').click()
  await page.locator('button.row').first().waitFor()
  await choose(page, 'Bachelor’s major', 'music')
  check(/^Music Visual and performing arts · \d+ schools show pay$/.test((await page.getByRole('option').first().innerText()).replace(/\s+/g, ' ')), 'a major in the menu names its family and how many schools show pay')
  check((await page.locator('.drop').innerText()).includes('Everyday name, federal name, or family.'), 'and the menu says a family can be searched')
  await shot(page, `family-${colorScheme}`)
  await page.getByRole('combobox', { name: 'Bachelor’s major' }).fill('visual and perf')
  await page.getByRole('option').first().waitFor()
  const found = await page.getByRole('option').locator('b').allInnerTexts()
  check(found.includes('Music') && found.includes('Dance') && found[0].startsWith('Visual and performing arts'), `typing a family finds its majors: ${found.length}`)
  await page.keyboard.press('Escape')

  // ---- the tip comes back on each visit until a spot is picked. A visit is a tab: its pages share what the browser keeps.
  const tips = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme })
  const closing = await tips.newPage()
  await closing.goto(`${ORIGIN}/?tip${LA_CROSSE}`)
  await closing.locator('.maphint').waitFor()
  await closing.getByRole('button', { name: 'Hide this tip' }).click()
  await closing.reload()
  await closing.locator('button.row').first().waitFor()
  await settled(closing)
  check((await closing.locator('.maphint').count()) === 0, 'closed, the tip stays hidden for the rest of the visit')
  const visit = await tips.newPage()
  await visit.goto(`${ORIGIN}/?tip${LA_CROSSE}`)
  await visit.locator('button.row').first().waitFor()
  await settled(visit)
  check((await visit.locator('.maphint').count()) === 1, 'and comes back on the next visit')
  await visit.mouse.click(900, 450, { button: 'right' })
  await visit.getByText('Nearest town:').waitFor()
  await visit.close()
  const later = await tips.newPage()
  await later.goto(`${ORIGIN}/?tip${LA_CROSSE}`)
  await later.locator('button.row').first().waitFor()
  await settled(later)
  check((await later.locator('.maphint').count()) === 0, 'once a spot was picked, it is gone for good')
  await tips.close()
  check(problems.length === 0, `no errors${problems.length ? `: ${[...new Set(problems)].join('; ')}` : ''}`)
  await page.close()

  // ---- on a phone
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, colorScheme })
  const phone = await context.newPage()
  for (const view of ['about', 'data', 'credits']) {
    await phone.goto(`${ORIGIN}/?${view}#major=accounting&view=${view}`)
    await phone.locator('.words').waitFor()
    await phone.getByRole('button', { name: 'Raise the list' }).tap()
    await phone.waitForTimeout(500)
    check(!(await overflows(phone)), `phone, ${view}: nothing sticks out`)
    await shot(phone, `phone-${view}-${colorScheme}`)
  }
  await phone.goto(`${ORIGIN}/?campuses#major=accounting&view=school&school=240392`)
  await phone.locator('.campuses').waitFor()
  await phone.getByRole('button', { name: 'Raise the list' }).tap()
  await phone.waitForTimeout(500)
  check(!(await overflows(phone)) && !(await phone.locator('.rows--page .row--head').innerText()).includes('Graduates'), 'phone, a school with campuses: nothing sticks out, and the narrow list has no count column')
  await shot(phone, `phone-campuses-${colorScheme}`)
  await context.close()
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

async function themeChoice(browser) {
  console.log('the theme menu')
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, colorScheme: 'light' })
  const problems = []
  watch(page, problems)
  await page.goto(`${ORIGIN}/${LA_CROSSE}`)
  await page.locator('button.row').first().waitFor()
  const theme = () => page.evaluate(() => document.documentElement.dataset.theme)
  check((await theme()) === 'light', 'with no choice the page follows a light device')
  await page.getByRole('button', { name: 'Theme' }).click()
  const menu = page.getByRole('menu', { name: 'Theme' })
  check((await menu.getByRole('menuitemradio').allInnerTexts()).join(' | ') === 'Match this device | Light | Dark', 'the theme menu offers the device, light and dark')
  check((await menu.getByRole('menuitemradio', { checked: true }).innerText()) === 'Match this device', 'and marks the device as the choice')
  await shot(page, 'theme-menu')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  check((await theme()) === 'dark' && (await menu.count()) === 0, 'arrow keys and Enter choose dark, and the menu closes')
  check((await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))) === 'Theme', 'the focus goes back to the button')
  await page.reload()
  check((await theme()) === 'dark', 'the browser remembers dark on a light device')
  await page.locator('button.row').first().waitFor()
  await page.getByRole('button', { name: 'Theme' }).click()
  await menu.getByRole('menuitemradio', { name: 'Match this device' }).click()
  check((await theme()) === 'light' && (await page.evaluate(() => localStorage.getItem('gradvane.theme'))) === null, 'Match this device follows the device again and forgets the choice')
  await page.getByRole('button', { name: 'Theme' }).click()
  await page.keyboard.press('Escape')
  check((await menu.count()) === 0, 'Escape closes the menu')
  check(problems.length === 0, `no errors: ${problems.join('; ')}`)
  await page.close()
}

async function folding(browser) {
  console.log('the panel along the edge')
  for (const [width, wide] of [[1280, 640], [1920, 768]]) {
    const page = await browser.newPage({ viewport: { width, height: 800 }, colorScheme: 'light' })
    await page.goto(`${ORIGIN}/${LA_CROSSE}`)
    await page.locator('button.row').first().waitFor()
    const panel = await page.locator('.panel').boundingBox()
    check(panel.x === 0 && panel.y === 0 && Math.round(panel.width) === wide && panel.height === 800, `at ${width} pixels the panel runs down the left edge, ${wide} wide: ${Math.round(panel.width)}`)
    const key = await page.locator('.paykey--map').boundingBox()
    check(key.x >= wide + 8 && key.x <= wide + 16, `the key sits beside the panel: ${Math.round(key.x)}`)
    if (width !== 1280) {
      await page.close()
      continue
    }
    await settled(page)
    const before = await ringBox(page)
    await page.getByRole('button', { name: 'Hide the panel' }).click()
    await settled(page)
    const after = await ringBox(page)
    check((await page.locator('.panel').isHidden()) && Math.abs(after.x + after.width / 2 - 640) < 24, `Hide the panel gives the map the whole window: the circle is centered at ${Math.round(after.x + after.width / 2)}, was ${Math.round(before.x + before.width / 2)}`)
    check((await page.evaluate(() => document.activeElement?.textContent?.trim())) === 'Show list', 'the focus moves to Show list')
    const moved = await page.locator('.paykey--map').boundingBox()
    const unfold = await page.locator('.unfold').boundingBox()
    check(moved.x >= unfold.x + unfold.width + 4, 'the key moves clear of Show list')
    await shot(page, 'folded')
    await page.keyboard.press('Enter')
    // The map moves once the panel has its width again, a frame later.
    await page.waitForTimeout(200)
    await settled(page)
    check((await page.locator('.panel').isVisible()) && (await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))) === 'Hide the panel', 'Show list brings the panel back, with the focus on its button')
    const back = await ringBox(page)
    check(Math.abs(back.x - before.x) < 4, `and the circle goes back beside it: ${Math.round(back.x)}, was ${Math.round(before.x)}`)
    await page.close()
  }
}

async function explore(browser) {
  console.log('regional maps, alternative metrics, cost limits and private favorites')
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })
  const problems = []
  watch(page, problems)
  await page.goto(ORIGIN + '/#major=accounting')
  const first = page.locator('button.row').first()
  const regions = page.locator('.regions button')
  await regions.first().waitFor()
  check((await regions.allInnerTexts()).join('|') === 'Alaska 1|Hawaii 1|Puerto Rico 24', 'each inset counts its matching schools')
  await regions.last().click()
  await settled(page)
  const active = (await mapDots(page)).filter((one) => !one.faint)
  check(page.url().includes('state=PR') && await rows(page) === 24 && active.length === 24 && active.every(({ x, y }) => x > 640 && x < 1280 && y > 64 && y < 800), 'Puerto Rico opens its schools in both views')
  await page.getByRole('button', { name: 'Clear: show every school' }).click()
  await page.locator('.map-choice').click()
  await page.getByRole('menuitemradio', { name: 'Annual net price' }).click()
  await page.getByRole('button', { name: 'Cost limits' }).click()
  const dialog = page.locator('.explore-dialog')
  await dialog.getByLabel('Annual net price').fill('$18,000')
  await dialog.getByRole('button', { name: /Show .* schools/ }).click()
  const filtered = await rows(page)
  check(filtered > 0 && filtered < 666 && page.url().includes('map=net') && page.url().includes('net=18000'), 'the address records the selected metric and cost limit')
  await page.reload()
  await first.waitFor()
  await settled(page)
  const dots = await mapDots(page)
  check(await rows(page) === filtered && dots.length === filtered && dots.every((dot) => /^ramp-[34]$/.test(dot.kind)), 'a shared link restores the same results and colors below $20k')
  const [csv] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download CSV' }).click()])
  check((await readFile(await csv.path(), 'utf8')).trim().split('\n').length === filtered + 1, 'the CSV includes exactly the filtered rows')
  await first.click()
  const before = page.url()
  await page.getByRole('button', { name: 'Save to favorites' }).click()
  check(page.url() === before, 'saving a school leaves the shared link unchanged')
  await page.goto(ORIGIN + '/?new#major=all&net=0')
  await page.getByRole('button', { name: 'Favorites (1)' }).click()
  await dialog.locator('.saved-school button').first().click()
  await page.locator('.page__name .favorite[aria-pressed=true]').click()
  check(await page.getByRole('button', { name: 'Favorites (0)' }).isVisible(), 'favorites survive a different search and can be removed on the school page')
  await page.locator('.back button').click()
  await page.getByRole('button', { name: 'Clear cost limits' }).click()
  await first.waitFor()
  check(!page.url().includes('net='), 'the limits can be cleared from the results')
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto(ORIGIN + '/?phone#major=accounting&map=net')
  await first.waitFor()
  await page.locator('.grab').press('ArrowDown')
  await regions.first().waitFor()
  await page.locator('.map-choice').click()
  const menu = await page.locator('.menu').boundingBox()
  check(menu.x >= 0 && menu.x + menu.width <= 375, 'the metric menu fits a phone even with a short title')
  await page.getByRole('menuitemradio', { name: 'Admission rate' }).click()
  await regions.first().click()
  await page.locator('.panel[data-detent="half"]').waitFor()
  check(await rows(page) === 1 && page.url().includes('state=AK') && page.url().includes('map=admits'), 'on a phone an inset raises the results and preserves the color choice')
  await page.getByRole('button', { name: 'Sort and filter' }).click()
  await page.locator('.filters summary').click()
  await page.locator('.filters').getByRole('textbox', { name: 'Annual net price' }).fill('0')
  await page.getByRole('button', { name: 'Show 0 schools' }).click()
  check(await rows(page) === 0 && !await overflows(page), 'a phone can narrow to zero results without overflow')
  await page.getByRole('button', { name: 'Clear cost limits' }).click()
  check(await rows(page) === 1, 'clearing the cost limit keeps the state')
  check(problems.length === 0, problems.join(', ') || 'no errors')
  await page.close()
}

// Passes named after the command run alone, as in "npm run smoke -- theme phone". None runs every pass.
const only = process.argv.slice(2)
const run = (name) => only.length === 0 || only.includes(name)

await mkdir(OUT, { recursive: true })
const server = await startPreview()
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  if (run('explore')) await explore(browser)
  if (run('comparison')) await comparison(browser)
  for (const colorScheme of ['light', 'dark']) {
    if (run('desktop')) await desktop(browser, colorScheme)
    if (run('phone')) await phone(browser, colorScheme)
    if (run('whole')) await wholeUS(browser, colorScheme)
    if (run('all')) await allMajors(browser, colorScheme)
    if (run('notes')) await notes(browser, colorScheme)
  }
  if (run('theme')) await themeChoice(browser)
  if (run('fold')) await folding(browser)
  if (run('rare')) await rare(browser)
  if (run('navigation')) await navigation(browser)
  if (run('trouble')) await trouble(browser)
  if (run('sizes')) await sizes(browser)
} finally {
  await browser.close()
  server.kill()
}
console.log(failures === 0 ? 'Smoke test passed.' : `${failures} checks failed.`)
process.exitCode = failures === 0 ? 0 : 1
