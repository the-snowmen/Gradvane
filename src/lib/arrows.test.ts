import { describe, expect, it } from 'vitest'

import { arrowStep } from './arrows'

describe('the arrow keys in a chart', () => {
  it('go to the next or the one before, and stop at the ends', () => {
    expect(arrowStep('ArrowRight', 2, 5)).toBe(3)
    expect(arrowStep('ArrowDown', 4, 5)).toBe(4)
    expect(arrowStep('ArrowLeft', 0, 5)).toBe(0)
    expect(arrowStep('ArrowUp', 3, 5)).toBe(2)
  })

  it('start at the first going forward and the last going back', () => {
    expect(arrowStep('ArrowRight', -1, 5)).toBe(0)
    expect(arrowStep('ArrowLeft', -1, 5)).toBe(4)
  })

  it('go to the ends with Home and End, from anywhere', () => {
    expect(arrowStep('Home', -1, 5)).toBe(0)
    expect(arrowStep('Home', 3, 5)).toBe(0)
    expect(arrowStep('End', -1, 5)).toBe(4)
  })

  it('do nothing for other keys or no marks', () => {
    expect(arrowStep('a', 1, 5)).toBeNull()
    expect(arrowStep('ArrowRight', -1, 0)).toBeNull()
  })
})
