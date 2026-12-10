// Where things go in the charts, in pixels.

import type { Scale } from './pay'

/** The place of a pay figure on a scale that runs from `from` to `to`. */
export const along = (pay: number, scale: Scale, from: number, to: number): number => from + ((pay / 1000 - scale.low) / (scale.high - scale.low)) * (to - from)

/** The values a scale of counts names, from 0 to `most`: at most five, in round steps. */
export function countTicks(most: number): number[] {
  const step = [1, 2, 5, 10, 20, 50, 100, 200].find((size) => most / size <= 5) ?? 500
  return Array.from({ length: Math.floor(most / step) }, (_, i) => (i + 1) * step)
}

export interface Label {
  text: string
  /** The middle of the label. */
  x: number
  width: number
}

/** Moves labels on one line apart so they do not touch, and keeps them between two edges. */
export function apart(labels: readonly Label[], left: number, right: number, gap = 6): Label[] {
  const out = labels.map((label) => ({ ...label })).toSorted((a, b) => a.x - b.x)
  for (let i = 1; i < out.length; i++) {
    const short = out[i - 1].width / 2 + out[i].width / 2 + gap - (out[i].x - out[i - 1].x)
    if (short > 0) {
      out[i - 1].x -= short / 2
      out[i].x += short / 2
    }
  }
  // Push in from the right edge, then from the left.
  let edge = right
  for (const label of out.toReversed()) {
    label.x = Math.min(label.x, edge - label.width / 2)
    edge = label.x - label.width / 2 - gap
  }
  edge = left
  for (const label of out) {
    label.x = Math.max(label.x, edge + label.width / 2)
    edge = label.x + label.width / 2 + gap
  }
  return out
}
