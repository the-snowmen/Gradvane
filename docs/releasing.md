# Releasing

For a separate deployment, see [Host your own copy](#host-your-own-copy).

## Release Gradvane

Finished changes go to the `dev` branch, and `main` holds what is released. Run the checks
on the computer the change is made on, before a push to `dev` and again before a release.
Follow [Development](../README.md#development) and run `.venv/bin/python -m pytest`
when pipeline files change.

A private server builds each `dev` revision with `npm ci`, `npm test` and `npm run build`,
and serves the latest one that passes on a private network, so a change can be tried before
a release. It does not run the linter, the pipeline's tests or the smoke test.

`wrangler.jsonc` sets the app up to be served by Cloudflare Workers, as static files, at
`https://gradvane.mikehuang.dev`. To release, merge `dev`
into `main` and push `main`. The upload is then done by hand, from a clean checkout of that
commit on `main`, with a Cloudflare account that manages `mikehuang.dev`:

```sh
npm ci
npm run build
npx wrangler@4 login    # once on each computer
npx wrangler@4 deploy
```

`wrangler deploy` uploads the contents of `dist/` to the Worker `gradvane` and attaches the
address to it. It is live when the command ends. Do not make a DNS record for that name by
hand: Cloudflare makes it.

The build also writes `dist/_headers` (`src/lib/cacheHeaders.ts`), which tells Cloudflare
that a browser can keep each file with a hash in its name for a year. It names the files
one by one: a rule for the whole folder would also cover a missing file, and a browser
could keep that 404 for a year. The page itself has no rule, so a release shows at the
next visit.

- To check the build against Cloudflare's limits without uploading anything, run
  `npx wrangler@4 deploy --dry-run`.
- After a deploy, open the page, choose a major and a town, and press a school.
- To undo a release, open the Worker in the Cloudflare dashboard, go to Deployments and roll
  back to an earlier one.

## Host your own copy

Run `npm run build` and serve `dist/` on a static host. Relative paths work at
the domain root or under a subpath. Search settings follow the `#` in the
address, so shared searches need no server rewrites.

Before hosting your own version, check the following items.

- Follow the [trademark terms](../TRADEMARK.md) for the name and icon.
  Keep the copyright notice and [MIT license](../LICENSE).
- Replace the social preview addresses in [index.html](../index.html) and
  update [the sharing test](../src/share.test.ts) to match your host.
- If you change the data, point `NOTES_URL` in
  [src/lib/sources.ts](../src/lib/sources.ts) at your dated source notes.
  The `source` column in exported CSVs uses this address.
- [wrangler.jsonc](../wrangler.jsonc) names the owner’s Cloudflare Worker and
  domain. Use your own settings or omit this configuration on another host.

## Screenshots and shared links

The [README screenshot](accounting-madison.png) shows the
[Madison example](../README.md#try-it-near-madison-wisconsin) at 100 miles
with Marquette University selected. To refresh it, follow the example in the
light theme at 1400 × 826 pixels. Keep the map credits visible and check the
alt text and figures against the release.

The social preview is a separate image, [public/share.jpg](../public/share.jpg).
When the map or description changes, run `npm run build && npm run share`
to redraw it with printed credits. The script stops for review if the tile
provider changes the attribution. Run `npm run build` again to include the new
image in `dist/`.

## Design tokens

The shared palette and fonts are in [src/styles/](../src/styles/). The app
uses IBM Plex Sans, Gradvane’s grays (`--gv-*`), four violet steps for pay
(`--pay-1` to `--pay-4`) and four blue steps for other map metrics.
[Contrast tests](../src/styles/tokens.test.ts) check text at 4.5:1 and pay
dots at 3:1 in both themes.

The owner updates the shared source first and runs `npm run tokens` to copy
the committed file. This command needs the owner’s separate design repository.
The public checkout already has the copy it needs. The test suite skips the comparison
with the original when that repository is absent.
