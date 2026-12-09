import { expect, it } from 'vitest'

import { FLAGS, along, apart, flags } from './axis'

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

it('hangs each of two names from its own mark, on a line of its own', () => {
  for (const [state, us] of [[40, 120], [120, 40], [80, 82], [75, 75]]) {
    const [upper, lower] = flags([{ of: 'state', x: state }, { of: 'us', x: us }])
    // The mark on the right has the upper line, so its pole passes to the right of the lower name.
    expect(upper.mark.x).toBeGreaterThanOrEqual(lower.mark.x)
    expect(new Set([upper.mark.of, lower.mark.of]).size).toBe(2)
    expect(upper.y).toBeLessThan(lower.y)
    // A pole starts under its own name's line, and the lower name clears the scale's values.
    expect(upper.top).toBeLessThan(upper.y)
    expect(lower.top).toBeGreaterThan(upper.y)
    expect(lower.y).toBeLessThan(FLAGS.ticks - 10)
    expect(FLAGS.ticks).toBeLessThan(FLAGS.height)
  }
})
