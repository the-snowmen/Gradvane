import { describe, expect, it } from 'vitest'

import { cacheHeaders } from './cacheHeaders'

describe('the cache rules for the host', () => {
  it('names each file with a hash, and nothing else', () => {
    const rules = cacheHeaders(['index.html', 'llms.txt', 'assets/plain.js', 'assets/projects/story-BzKv_p-Q.js', 'assets/portfolio-Cf-J67dU.js'])
    expect(rules.split('\n').filter((line) => line.startsWith('/'))).toEqual(['/assets/portfolio-Cf-J67dU.js', '/assets/projects/story-BzKv_p-Q.js'])
    expect(rules).toContain('/assets/portfolio-Cf-J67dU.js\n  Cache-Control: public, max-age=31536000, immutable\n')
    // A rule for a whole folder would also cover its missing files.
    expect(rules).not.toContain('*')
  })

  it('stops the build when there are more rules than the host reads', () => {
    expect(() => cacheHeaders(Array.from({ length: 101 }, (_, i) => `assets/a-${String(i).padStart(8, '0')}.js`))).toThrow('101 rules')
  })
})
