/** Cloudflare reads at most this many rules from a `_headers` file. */
const MOST_RULES = 100

/** Cloudflare's `_headers` file for a build. A file whose name holds a hash of
 *  its content never changes, so a browser can keep it for a year. The host
 *  asks for everything else again on each visit.
 *
 *  Each file gets a rule of its own. With one rule for the whole folder, the
 *  host also puts the year on the 404 for a missing file, and a visit in the
 *  middle of a release could leave a browser without that file for as long. */
export function cacheHeaders(files: string[]): string {
  const hashed = files.filter((file) => /^assets\/.*-[\w-]{8}\.\w+$/.test(file)).sort()
  if (hashed.length > MOST_RULES) throw new Error(`${hashed.length} rules for _headers; Cloudflare reads ${MOST_RULES}`)
  return hashed.map((file) => `/${file}\n  Cache-Control: public, max-age=31536000, immutable\n`).join('\n')
}
