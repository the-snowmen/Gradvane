import { expect, it } from 'vitest'

import { tipShows } from './MapTip'

it('shows the tip on each visit until a spot is picked once', () => {
  expect(tipShows(null, null)).toBe(true)
  // Closed: gone for the visit, back on the next one.
  expect(tipShows(null, 'closed')).toBe(false)
  // Picked, in any way: gone for good, closed or not.
  expect(tipShows('used', null)).toBe(false)
  expect(tipShows('used', 'closed')).toBe(false)
  // What closing it kept before does not hide it now.
  expect(tipShows('seen', null)).toBe(true)
})
