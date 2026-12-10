// Moving through marks in a chart with the keyboard.

const STEPS: Readonly<Record<string, number>> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Home: -Infinity, End: Infinity }

/**
 * Where a key moves to among `length` marks in order, from the one at `at` (-1 for none).
 * Right and down go to the next, left and up to the one before, Home and End to the ends.
 * From none, the first step forward goes to the first and back to the last. Null for any
 * other key, or no marks.
 */
export function arrowStep(key: string, at: number, length: number): number | null {
  const step = STEPS[key]
  if (step === undefined || length === 0) return null
  if (!Number.isFinite(step)) return step > 0 ? length - 1 : 0
  if (at === -1) return step > 0 ? 0 : length - 1
  return Math.min(length - 1, Math.max(0, at + step))
}
