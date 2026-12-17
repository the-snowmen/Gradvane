import { readFileSync } from 'node:fs'
import path from 'node:path'

import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'

import { DataSources } from '../ui/Sources'
import { SoftwareCredits } from '../ui/SoftwareCredits'
import { NOTES_URL, SOURCES } from './sources'

interface Listed {
  publisher: string
  release: string
}
const read = (file: string) => readFileSync(path.resolve(import.meta.dirname, '../..', file), 'utf8')
const manifest = JSON.parse(read('public/data/manifest.json')) as { sources: Record<string, Listed>; downloads: { release: string } }
const sources = Object.values(SOURCES)
const entries = renderToStaticMarkup(createElement(DataSources)).split('<div class="source">').slice(1)
const version = (name: string) => (JSON.parse(read(`node_modules/${name}/package.json`)) as { version: string }).version

it('names every source the data files were made from, once', () => {
  expect(sources.flatMap((source) => source.keys).toSorted()).toEqual(Object.keys(manifest.sources).toSorted())
})

it('shows the source, publisher, release and linked terms together for every input', () => {
  for (const source of sources) {
    const entry = entries.find((row) => row.includes(source.name))
    expect(entry).toContain(`href="${source.href}"`)
    expect(entry).toMatch(/<small>.*<a href="https:\/\//)
    for (const key of source.keys) {
      const { publisher, release } = manifest.sources[key]
      expect(entry, key).toContain(publisher)
      for (const word of release.match(/[A-Z][a-z]+|\d{4}/g) ?? []) expect(entry, key).toContain(word)
    }
  }
})

it('keeps the basemap and its two licenses separate from the tables', () => {
  expect(entries).toHaveLength(sources.length + 1)
  const map = entries.at(-1)
  for (const label of ['OpenFreeMap', 'OpenMapTiles', 'CC BY 4.0', 'OpenStreetMap contributors', 'Open Database License 1.0', 'Privacy policy']) {
    expect(map).toContain(label)
  }
})

it('points the CSV credit to the same dated notes as the download page', () => {
  const latest = JSON.parse(read('public/downloads/latest.json')) as { release: string; notes: { file: string } }
  expect(latest.release).toBe(manifest.downloads.release)
  expect(latest.notes.file).toBe(`${latest.release}/SOURCES.txt`)
  expect(NOTES_URL).toBe(`https://gradvane.mikehuang.dev/downloads/${latest.notes.file}`)
  expect(read(`public/downloads/${latest.notes.file}`)).toContain(SOURCES.scorecard.href)
})

it('credits each installed UI package and includes the shared MIT license in full', () => {
  const credits = renderToStaticMarkup(createElement(SoftwareCredits))
  const license = read('src/ui/react-license.txt')
  for (const [name, label] of [['react', 'React'], ['react-dom', 'React DOM'], ['scheduler', 'Scheduler']]) {
    expect(credits).toContain(`${label} ${version(name)}`)
    expect(read(`node_modules/${name}/LICENSE`)).toBe(license)
  }
  expect(credits.replaceAll(/<\/?p>/g, '')).toContain(license.replaceAll('"', '&quot;'))
  expect(credits).toContain(`MapLibre GL JS ${version('maplibre-gl')}`)
})

it('ships the MapLibre, bundled package and IBM notices for the versions in use', () => {
  const notices = read('public/maplibre-notices.txt')
  expect(notices).toContain(`MapLibre GL JS ${version('maplibre-gl')}`)
  expect(notices).toContain(read('node_modules/maplibre-gl/LICENSE.txt'))
  const bundled = [...notices.matchAll(/^([@\w/-]+) (\d+\.\d+\.\d+)\n-+$/gm)]
  expect(bundled).toHaveLength(18)
  // MapLibre ships prebuilt bundles. A dependency npm installed alongside them may be newer.
  const packages = new Set<string>()
  for (const file of ['maplibre-gl', 'maplibre-gl-worker']) {
    const map = JSON.parse(read(`node_modules/maplibre-gl/dist/${file}.mjs.map`)) as { sources: string[] }
    for (const source of map.sources) {
      for (const [, name] of source.matchAll(/node_modules\/((?:@[^/]+\/)?[^/]+)\//g)) packages.add(name)
    }
  }
  expect(bundled.map(([, name]) => name).toSorted()).toEqual([...packages].sort())
  const font = read('public/ibm-plex-sans-OFL.txt')
  expect(font).toContain('Copyright © 2017 IBM Corp. with Reserved Font Name "Plex"')
  expect(font).toContain(read('src/styles/fonts/ibm-plex-sans-OFL.txt').trim())
})
