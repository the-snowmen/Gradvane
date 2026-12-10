// What a site reads from the page to draw a shared link, and the picture it names.

import { readFileSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(import.meta.dirname, '..')
const page = readFileSync(path.join(ROOT, 'index.html'), 'utf8')
const tag = (name: string): string | undefined => page.match(new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)"`))?.[1]

/** The width and height of a JPEG file, from its frame header. */
function jpegSize(file: Buffer): [number, number] {
  let at = 2
  while (at < file.length) {
    const marker = file[at + 1]
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return [file.readUInt16BE(at + 7), file.readUInt16BE(at + 5)]
    at += 2 + file.readUInt16BE(at + 2)
  }
  throw new Error('no frame header')
}

describe('a shared link', () => {
  it('names the live address, a picture of it, and the large kind of card', () => {
    const url = new URL(tag('og:url')!)
    expect(url.href).toBe('https://gradvane.mikehuang.dev/')
    // The address Cloudflare serves, in wrangler.jsonc.
    expect(readFileSync(path.join(ROOT, 'wrangler.jsonc'), 'utf8')).toContain(url.host)
    expect(tag('og:image')).toBe(new URL('share.jpg', url).href)
    expect(tag('twitter:card')).toBe('summary_large_image')
    expect(tag('og:image:alt')).toMatch(/^A map of the United States/)
    expect(tag('og:description')).toBe(tag('description'))
  })

  it('has its picture in public/, at the size the tags give, and small', () => {
    const picture = readFileSync(path.join(ROOT, 'public', 'share.jpg'))
    expect(jpegSize(picture)).toEqual([Number(tag('og:image:width')), Number(tag('og:image:height'))])
    expect(jpegSize(picture)).toEqual([1200, 630])
    expect(picture.length).toBeLessThan(300_000)
  })
})
