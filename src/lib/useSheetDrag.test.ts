import { describe, expect, it } from 'vitest'

import { PEEK_PX, sheetVisible } from './useSheetDrag'

describe('the sheet on a phone', () => {
  it('shows the count and the key lowered, and leaves the map the top 44% halfway', () => {
    expect(sheetVisible('peek', 844)).toBe(PEEK_PX)
    expect(844 - sheetVisible('half', 844)).toBe(371)
    expect(sheetVisible('full', 844)).toBe(743)
  })
})
