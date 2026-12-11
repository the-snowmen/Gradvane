# Releasing

How the owner releases Gradvane to `https://gradvane.mikehuang.dev`. To run a copy of your
own, see "Host your own copy" in the README.

Finished changes go to the `dev` branch, and `main` holds what is released. Run the checks
on the computer the change is made on, before a push to `dev` and again before a release:
the ones under "Checks" in the README, and `.venv/bin/python -m pytest` when pipeline files changed.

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

- To check the build against Cloudflare's limits without uploading anything, run
  `npx wrangler@4 deploy --dry-run`.
- After a deploy, open the page, choose a major and a town, and press a school.
- To undo a release, open the Worker in the Cloudflare dashboard, go to Deployments and roll
  back to an earlier one.

## Design tokens

`src/styles/tokens.css` and the fonts beside it are copies from the Drafting Table, the
owner's private design repo. Do not edit the copy: change the Drafting Table's file, commit
it there, then run `npm run tokens`.
