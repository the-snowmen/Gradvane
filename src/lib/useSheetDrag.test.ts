import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { PEEK_PX, SHEET_VH, creditsInset, sheetVisible } from './useSheetDrag'

describe('the sheet on a phone', () => {
  it('shows the count and the key lowered, and leaves the map the top 44% halfway', () => {
    expect(sheetVisible('peek', 844)).toBe(PEEK_PX)
    expect(844 - sheetVisible('half', 844)).toBe(371)
    expect(sheetVisible('full', 844)).toBe(743)
  })
})

describe('the room the map credits keep above the sheet', () => {
  const H = 844
  const SHEET = Math.round(H * SHEET_VH)

  it('is the part of the sheet that shows, lowered and halfway', () => {
    expect(creditsInset(SHEET - PEEK_PX, H)).toBe(PEEK_PX)
    expect(creditsInset(SHEET - sheetVisible('half', H), H)).toBe(sheetVisible('half', H))
  })

  it('follows the sheet while it is dragged between the two', () => {
    expect(creditsInset(SHEET - 300, H)).toBe(300)
  })

  it('stops at the middle height, so the raised sheet covers the credits', () => {
    expect(creditsInset(0, H)).toBe(sheetVisible('half', H))
  })

  it('is what the stylesheet places the credits by, not a fixed height', () => {
    const css = readFileSync(fileURLToPath(new URL('../styles/app.css', import.meta.url)), 'utf8')
    expect(css).toMatch(/\.map \.maplibregl-ctrl-bottom-right \{[^}]*bottom: var\(--sheet-shown, 56dvh\);/)
    expect(css).not.toMatch(/bottom: 60dvh/)
  })
})
