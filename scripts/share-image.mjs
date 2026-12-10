// Draws the picture a link to Gradvane shows when it is shared: the map of every school that
// teaches accounting, in its pay colors, with the name, the line under it and the page's
// description on the left, and the map's credits in the corner. Picked in the Drafting Table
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
  await page.evaluate((bounds) => document.querySelector('.map').__map.fitBounds(bounds, { padding: { top: 40, bottom: 40, left: 470, right: 40 }, animate: false }), STATES_48)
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
    const column = text('div', 'position: absolute; left: 64px; top: 0; bottom: 0; width: 420px; display: flex; flex-direction: column; justify-content: center; gap: 18px', '')
    const icon = document.createElement('img')
    icon.src = './favicon.svg'
    icon.setAttribute('style', 'width: 64px; height: 64px')
    column.append(
      icon,
      text('div', 'font: 600 72px / 1 var(--gv-sans); letter-spacing: -0.02em', 'Gradvane'),
      text('div', 'color: var(--gv-ink-2); font: 400 30px / 1.25 var(--gv-sans)', document.querySelector('.name span').textContent),
      text('div', 'color: var(--gv-ink-3); font: 400 22px / 1.4 var(--gv-sans)', meta('description')),
    )
    // The map's own credits, as the page shows them, since the picture is a map too.
    const credits = document.querySelector('.maplibregl-ctrl-attrib-inner')?.textContent.trim() ?? ''
    words.append(
      column,
      text('div', 'position: absolute; left: 64px; bottom: 44px; color: var(--gv-ink-3); font: 500 20px / 1 var(--gv-sans)', new URL(meta('og:url')).host),
      text('div', 'position: absolute; right: 10px; bottom: 8px; padding: 2px 6px; border-radius: 3px; background: var(--gv-surface); color: var(--gv-ink-3); font-size: 11px', credits),
    )
    document.body.append(words)
    return Promise.all([document.fonts.ready, icon.decode()])
  })
  await page.screenshot({ path: FILE, type: 'jpeg', quality: 88 })
  console.log(`Saved ${path.relative(ROOT, FILE)}`)
} finally {
  await browser.close()
  server.kill()
}
