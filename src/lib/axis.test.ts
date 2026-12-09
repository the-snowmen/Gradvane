import { expect, it } from 'vitest'

import { along, apart } from './axis'

it('places a figure on its scale', () => {
  expect(along(75_000, { low: 50, high: 100, ticks: [] }, 10, 110)).toBe(60)
})

it('keeps labels apart and inside', () => {
  const free = apart([{ text: 'a', x: 30, width: 20 }, { text: 'b', x: 80, width: 20 }], 0, 150)
  expect(free.map((label) => label.x)).toEqual([30, 80])
  for (const [a, b] of [[70, 75], [2, 4], [148, 149], [149, 148]]) {
    const [first, second] = apart([{ text: 'WI', x: a, width: 60 }, { text: 'US', x: b, width: 60 }], 0, 150)
    expect(second.x - first.x).toBeGreaterThanOrEqual(66)
    expect(first.x).toBeGreaterThanOrEqual(30)
    expect(second.x).toBeLessThanOrEqual(120)
    expect(first.text).toBe(a <= b ? 'WI' : 'US')
  }
})
