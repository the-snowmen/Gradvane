import { readFileSync } from 'node:fs'
import path from 'node:path'

import { expect, it } from 'vitest'

import { SOURCES } from './sources'

interface Listed {
  publisher: string
  release: string
}
const manifest = JSON.parse(readFileSync(path.resolve(import.meta.dirname, '../../public/data/manifest.json'), 'utf8')) as { sources: Record<string, Listed> }

it('names every source the data files were made from, once', () => {
  expect(SOURCES.flatMap((source) => source.keys).toSorted()).toEqual(Object.keys(manifest.sources).toSorted())
})

it('names the release and the publisher the data files were made from', () => {
  for (const source of SOURCES) {
    for (const key of source.keys) {
      const { publisher, release } = manifest.sources[key]
      expect(source.by, key).toBe(publisher)
      // "October 2026" for the College Scorecard, and the year of a release for the others.
      for (const word of release.match(/[A-Z][a-z]+|\d{4}/g) ?? []) expect(source.release, `${key}: ${release}`).toContain(word)
    }
  }
})

it('gives each source its own page, its terms, and words that end in a period', () => {
  for (const source of SOURCES) {
    expect(source.href, source.name).toMatch(/^https:\/\//)
    expect(source.gives, source.name).toMatch(/\.$/)
    expect(source.terms, source.name).toMatch(/\.$/)
  }
  expect(new Set(SOURCES.map((source) => source.name)).size).toBe(SOURCES.length)
})
