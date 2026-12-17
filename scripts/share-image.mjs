// Draws the picture a link to Gradvane shows when it is shared: the map of every school that
// teaches accounting, in its pay colors, with the name, the line under it and the page's
// description on the left, and two lines of credits below. Picked in the Drafting Table
// layout gradvane-share-and-degree-2026-12-10.
//
//   npm run build && npm run share
//
// Serves dist/ with `vite preview`, opens the page in the installed Chrome at 1,200 by 630
// pixels, the size sites ask for, and saves public/share.jpg. Run it again when the look of the
// map or the words change, then build again, as the build copies public/ into dist/.

import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { chromium } from 'playwright-core'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const FILE = path.join(ROOT, 'public', 'share.jpg')
const PORT = 4186
const ORIGIN = `http://localhost:${PORT}`
/** The 48 states, west, south, east and north. */
const STATES_48 = [[-124.6, 24.6], [-67, 49.2]]

if (!existsSync(path.join(ROOT, 'dist', 'index.html'))) throw new Error('dist/ is missing: run `npm run build` first')
const server = spawn(process.execPath, [path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'), 'preview', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore' })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      if ((await fetch(`${ORIGIN}/`)).ok) break
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  // One picture, in the light theme.
  const context = await browser.newContext({ viewport: { width: 1200, height: 630 }, colorScheme: 'light' })
  await context.addInitScript(() => localStorage.setItem('gradvane.map-tip', 'used'))
  const page = await context.newPage()
  await page.goto(`${ORIGIN}/#major=accounting`)
  await page.locator('button.row').first().waitFor()
  const settled = () =>
    page
      .waitForFunction(() => {
        const map = document.querySelector('.map')?.__map
        return map && map.loaded() && map.areTilesLoaded() && !map.isMoving()
      }, null, { timeout: 30_000 })
      .then(() => page.waitForTimeout(700))
  await settled()
  // Only the map is drawn, with the 48 states on the right and room for the words on the left.
  await page.addStyleTag({
    content: `.stage > :not(.map), .map > :not(.maplibregl-canvas-container), .maplibregl-canvas-container > :not(canvas),
      .maplibregl-control-container { visibility: hidden !important; }`,
  })
  await page.evaluate((bounds) => document.querySelector('.map').__map.fitBounds(bounds, { padding: { top: 24, bottom: 96, left: 470, right: 40 }, animate: false }), STATES_48)
  await settled()
  // The words come from the page itself, so they stay as the page says them.
  await page.evaluate(() => {
    const meta = (name) => document.querySelector(`meta[name="${name}"], meta[property="${name}"]`).content
    const words = document.createElement('div')
    words.setAttribute('style', 'position: fixed; inset: 0; z-index: 10; font-family: var(--gv-sans); color: var(--gv-ink); background: linear-gradient(90deg, var(--gv-surface) 0 34%, transparent 52%)')
    const text = (tag, style, content) => {
      const part = document.createElement(tag)
      part.setAttribute('style', style)
      part.textContent = content
      return part
    }
    const column = text('div', 'position: absolute; left: 64px; top: 0; bottom: 64px; width: 420px; display: flex; flex-direction: column; justify-content: center; gap: 18px', '')
    const icon = document.createElement('img')
    icon.src = './favicon.svg'
    icon.setAttribute('style', 'width: 64px; height: 64px')
    column.append(
      icon,
      text('div', 'font: 600 72px / 1 var(--gv-sans); letter-spacing: -0.02em', 'Gradvane'),
      text('div', 'color: var(--gv-ink-2); font: 400 30px / 1.25 var(--gv-sans)', document.querySelector('.name span').textContent),
      text('div', 'color: var(--gv-ink-3); font: 400 22px / 1.4 var(--gv-sans)', meta('description')),
    )
    // Links are lost in a JPEG. Print the project domain, design license and full data credit.
    // Stop if the provider changes the credits so no new attribution is silently dropped.
    const source = document.querySelector('.maplibregl-ctrl-attrib-inner')
    if (!source) throw new Error('Missing map attribution')
    const expected = ['https://openfreemap.org/', 'https://openmaptiles.org/', 'https://www.openstreetmap.org/copyright']
    const links = [...source.querySelectorAll('a')].map((a) => a.href.replace('https://www.openmaptiles.org/', 'https://openmaptiles.org/'))
    const parts = source.textContent.trim().split(/\s*\|\s*/)
    if (links.length !== expected.length || !expected.every((url) => links.includes(url)) || parts.length !== 2 ||
        !parts[0].includes('College Scorecard') || parts[1].replace(/\s+/g, ' ') !== 'OpenFreeMap © OpenMapTiles Data from OpenStreetMap') {
      throw new Error('Review the current tile-provider credits before export')
    }
    const data = parts[0].replace(/^Data:\s*/, '').replaceAll('; ', ' · ')
    const mapCredit = `OpenFreeMap · © OpenMapTiles.org (CC BY 4.0) · © OpenStreetMap contributors · ${expected[2]}`
    const footer = text('div', `position: absolute; left: 0; right: 0; bottom: 0; box-sizing: border-box; height: 64px;
      border-top: 1px solid var(--gv-line); display: flex; gap: 20px; justify-content: space-between; align-items: center;
      background: var(--gv-surface); color: var(--gv-ink-2); padding: 0 36px 0 64px; white-space: nowrap`, '')
    const site = text('div', 'font: 500 20px / 1 var(--gv-sans)', new URL(meta('og:url')).host)
    const credit = text('div', 'font: 400 14px / 1.55 var(--gv-sans); text-align: right', '')
    credit.append(text('div', '', data), text('div', '', mapCredit))
    footer.append(site, credit)
    words.append(column, footer)
    document.body.append(words)
    return Promise.all([document.fonts.ready, icon.decode()]).then(() => {
      if (footer.scrollWidth > footer.clientWidth || footer.scrollHeight > footer.clientHeight) throw new Error('Share credits do not fit')
    })
  })
  await page.screenshot({ path: FILE, type: 'jpeg', quality: 88 })
  console.log(`Saved ${path.relative(ROOT, FILE)}`)
} finally {
  await browser.close()
  server.kill()
}
