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
    // --sheet-ty is set from code while the app runs.
    expect([...used].filter((name) => !dark.has(name) && name !== '--sheet-ty')).toEqual([])
  })
})
