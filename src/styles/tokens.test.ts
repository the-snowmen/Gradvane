// The rules the design tokens come with: the copy here is the Drafting Table's
// committed file, and no other file holds a color value.

import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { PALETTE_TOKENS } from '../map/palette'

const ROOT = path.resolve(import.meta.dirname, '../..')
const COPY = path.join(ROOT, 'src/styles/tokens.css')
const TABLE = path.resolve(ROOT, '../Drafting Table')
const tokens = readFileSync(COPY, 'utf8')

/** The `--name: value` pairs of one block of tokens.css. */
function block(selector: string): Map<string, string> {
  const start = tokens.indexOf(`${selector} {`)
  if (start === -1) throw new Error(`tokens.css has no ${selector} block`)
  return new Map(Array.from(tokens.slice(start, tokens.indexOf('\n}', start)).matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g), (found) => [found[1], found[2].trim()]))
}

const dark = block(':root')
const light = block(":root[data-theme='light']")

/** A color written out: hex, or a color function with numbers in it. */
const COLOR = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(\s*[\d.]/gi

function sourceFiles(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(folder, entry.name)
    if (entry.isDirectory()) return sourceFiles(full)
    return /\.(ts|tsx|css)$/.test(entry.name) && !entry.name.endsWith('.test.ts') && full !== COPY ? [full] : []
  })
}

describe('design tokens', () => {
  it.skipIf(!existsSync(TABLE))('the copy is the Drafting Table’s committed file, unchanged', () => {
    const source = spawnSync('git', ['show', 'HEAD:tokens/tokens.css'], { cwd: TABLE, encoding: 'utf8' })
    expect(source.status).toBe(0)
    expect(tokens, 'Run "npm run tokens" to refresh the copy').toBe(source.stdout)
  })

  it('no file but tokens.css holds a color value', () => {
    const found = sourceFiles(path.join(ROOT, 'src')).flatMap((file) => (readFileSync(file, 'utf8').match(COLOR) ?? []).map((color) => `${path.relative(ROOT, file)}: ${color}`))
    expect(found).toEqual([])
  })

  it('the page colors index.html sets before the styles load are the --bg token', () => {
    expect(new Set(readFileSync(path.join(ROOT, 'index.html'), 'utf8').match(COLOR))).toEqual(new Set([dark.get('--bg'), light.get('--bg')]))
  })

  it('every color the map asks for has a dark and a light value', () => {
    for (const name of Object.values(PALETTE_TOKENS)) {
      expect(dark.get(name), `${name}, dark`).toBeTruthy()
      expect(light.get(name), `${name}, light`).toBeTruthy()
    }
  })

  it('the tokens the styles use all exist', () => {
    const used = new Set(sourceFiles(path.join(ROOT, 'src')).flatMap((file) => Array.from(readFileSync(file, 'utf8').matchAll(/var\((--[a-z0-9-]+)/g), (found) => found[1])))
    // --sheet-ty, --sheet-shown and --panel-width are set from code while the app runs, and --side-w by app.css for the panel's width.
    const own = new Set(['--sheet-ty', '--sheet-shown', '--panel-width', '--side-w'])
    expect([...used].filter((name) => !dark.has(name) && !own.has(name))).toEqual([])
  })

  it('every font file the tokens name is in the fonts folder', () => {
    const files = Array.from(tokens.matchAll(/url\('\.\/fonts\/([^']+)'\)/g), (found) => found[1])
    expect(files).toContain('ibm-plex-sans-latin-wght.woff2')
    for (const file of files) expect(existsSync(path.join(ROOT, 'src/styles/fonts', file)), file).toBe(true)
  })

  it('every font file has its license text beside it', () => {
    const fonts = path.join(ROOT, 'src/styles/fonts')
    const files = readdirSync(fonts).filter((name) => name.endsWith('.woff2'))
    expect(files.length).toBeGreaterThan(0)
    for (const file of files) {
      const text = path.join(fonts, `${file.replace(/-latin.*$/, '')}-OFL.txt`)
      expect(existsSync(text), `${file} needs ${path.basename(text)}`).toBe(true)
      expect(readFileSync(text, 'utf8'), path.basename(text)).toContain('SIL Open Font License, Version 1.1')
    }
  })

  describe.each([
    ['dark', dark],
    ['light', light],
  ])('contrast, %s', (_, values) => {
    const of = (name: string): string => {
      const value = values.get(name)
      if (!value || !/^#[0-9a-f]{6}$/i.test(value)) throw new Error(`${name} is not a six-digit hex color`)
      return value
    }

    it('text reads at 4.5:1 or more on both panel grays', () => {
      for (const ink of ['--gv-ink', '--gv-ink-2', '--gv-ink-3'])
        for (const ground of ['--gv-surface', '--gv-surface-2', '--gv-select']) expect(contrast(of(ink), of(ground)), `${ink} on ${ground}`).toBeGreaterThanOrEqual(4.5)
    })

    it('a pay dot stands out at 3:1 or more on map land and on the panel', () => {
      for (const step of ['--pay-1', '--pay-2', '--pay-3', '--pay-4'])
        for (const ground of ['--basemap-land', '--gv-surface']) expect(contrast(of(step), of(ground)), `${step} on ${ground}`).toBeGreaterThanOrEqual(3)
    })

    it('the four pay steps get steadily darker, or steadily lighter', () => {
      const steps = ['--pay-1', '--pay-2', '--pay-3', '--pay-4'].map((step) => luminance(of(step)))
      const rising = steps.every((value, i) => i === 0 || value > steps[i - 1])
      const falling = steps.every((value, i) => i === 0 || value < steps[i - 1])
      expect(rising || falling).toBe(true)
    })
  })
})

/** WCAG relative luminance of a #rrggbb color. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const channel = parseInt(hex.slice(at, at + 2), 16) / 255
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast ratio of two #rrggbb colors. */
function contrast(a: string, b: string): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (high + 0.05) / (low + 0.05)
}
