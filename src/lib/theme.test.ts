import { readFileSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { THEME_KEY, choiceFrom, themeFor } from './theme'

describe('the theme', () => {
  it('a stored light or dark wins over the device', () => {
    expect(themeFor('light', true)).toBe('light')
    expect(themeFor('dark', false)).toBe('dark')
  })

  it('"Match this device" follows the device', () => {
    expect(themeFor('auto', true)).toBe('dark')
    expect(themeFor('auto', false)).toBe('light')
  })

  it('anything stored but light or dark counts as no choice', () => {
    expect(choiceFrom(null)).toBe('auto')
    expect(choiceFrom('auto')).toBe('auto')
    expect(choiceFrom('sepia')).toBe('auto')
    expect(choiceFrom('dark')).toBe('dark')
  })

  it('index.html reads the same key before the first paint', () => {
    const html = readFileSync(path.resolve(import.meta.dirname, '../../index.html'), 'utf8')
    expect(html).toContain(`'${THEME_KEY}'`)
  })
})
