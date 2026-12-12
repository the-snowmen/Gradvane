# Workspace rules

The same file sits in every repo of this workspace. The master copy is in the Drafting
Table repo (`.claude/rules/workspace.md`); change it there and run that repo's
`tools/sync-rules.sh`. Do not edit a copy in another repo.

## The workspace

Each app is its own git repo in its own folder, side by side in one parent folder that
is not a repo. Keep a change inside the repo it belongs to. Never nest one repo in
another, and never run git from the parent folder.

| Folder | What it is |
|---|---|
| `Portfolio Map/` | The Portfolio Page: the map-based portfolio site |
| `Markout/` | Dig-conflict checker (FastAPI + PostGIS + React) |
| `Overture Explorer/` | Draw an area, export Overture data (DuckDB-WASM) |
| `Prospect Atlas/` | Businesses near a modeled network, Dane County (DuckDB-WASM) |
| `Isovell/` | Rust map-data engine (native and WebAssembly) that the apps share. It has no site of its own. |
| `Mapvane/` | KML/KMZ viewer built on Isovell (TypeScript, MapLibre). |
| `Isovell Construct/` | Simple 3D models of real buildings, built from their footprints and shown on a map (Rust, SQLite, MapLibre). |
| `Gradvane/` | What college graduates earn, by major and place (Python and DuckDB pipeline, React, MapLibre) |
| `Terravane/` | How deep bedrock and the water table lie in Wisconsin soil, from the soil survey (PMTiles, React, MapLibre) |
| `Drafting Table/` | Private local design workbench. Never deployed. |

## UI changes start on the Drafting Table

Any change a person would see (layout, a new panel, a control that moves, colors, the
wording of a screen) starts as a layout in `../Drafting Table/layouts/`, not as code:

1. Read `../Drafting Table/CLAUDE.md` and `../Drafting Table/README.md`.
2. Write two or three variants as a layout there; "Today" first when the screen exists.
   The layout's summary says what is the same in every variant.
3. Give the user the link (`http://127.0.0.1:4170/?layout=<name>`); they pick, on that
   page or in chat.
4. Read the picks from that layout's `layout.json`, or take them from what the user said
   in chat ("Use recommended" is the recommended variant of every section). Build exactly
   that in the app.
5. Run the app's checks, look at the screenshots they save, and show the user one of the
   changed screen.
6. Tell the user every choice the mockup did not settle (a default, a wording, what
   happens at an edge) and what was not checked, so they can overrule it.

Skip this only for a fix with one obvious answer (a typo, a broken alignment, a contrast
bug), or when the user says to skip it. If `../Drafting Table` is not there (a cloud
checkout, another computer), say so and ask how to proceed instead of guessing a design.

## One look across the apps

`../Drafting Table/tokens/tokens.css` is the source for colors, type, spacing and
shape. An app holds a copy and does not edit it. Change the token there first, check
its `/kit/` page in light and dark, then copy it out. No color values outside a tokens
file.

## Shared links

Every app with a site has a picture that a shared link shows, as LinkedIn, chats and
other sites draw it. It follows the look picked for Gradvane in the layout
`gradvane-share-and-degree-2026-12-10`: 1,200 by 630 pixels, in the light theme, the
app's own map on the right, and its icon, name, the line under its name, its
description and its address on the left.

- A script in the app draws the picture from its build and saves it in `public/`, as
  Gradvane's `scripts/share-image.mjs` does. It takes the words from the page, so they
  stay as the page says them. Draw it again when the map's look or those words change.
- `index.html` names it with full addresses, the one place a full address is right,
  since sites read the page as served: `og:url`, `og:image` with `og:image:width`,
  `og:image:height` and `og:image:alt`, and `twitter:card` set to
  `summary_large_image`. A test checks the tags against the file.
- What the app's map shows in the picture is a choice: show the user the picture
  before it is committed.
- A new app gets its picture before its first release.

## Owner, license and name

Every repo names its owner the same way, in full: Mike Debao Huang.

- A repo whose code may be shared has a `LICENSE` with the MIT license and the line
  `Copyright (c) <year> Mike Debao Huang`. Its `package.json` says `"license": "MIT"` and
  `"author": "Mike Debao Huang"`; a Rust repo's `Cargo.toml` says `license = "MIT"`. A repo
  that is not to be shared has no `LICENSE` and says `"license": "UNLICENSED"`, as the
  Drafting Table does. Which kind a repo is, is the owner's choice: ask.
- An app with a name and an icon of its own has a `TRADEMARK.md`: Gradvane's, with the
  name and the icon's path changed. The README's section on licenses says the MIT license
  does not cover the name or the icon, and points to it. A name built on someone else's,
  as Overture Explorer is on Overture Maps, gets no `TRADEMARK.md` unless the owner asks.
- A new app gets these, and its share picture, before its first release.

## Writing

Everything a person reads is American English in plain words: screen text, docs,
READMEs, code comments, names in code, commit messages and pull requests.

- American spelling, always: color, center, gray, meter, behavior, organize, analyze,
  catalog, license (noun and verb), canceled, modeling, traveled. Never colour, centre,
  grey, metre, behaviour, organise, analyse, catalogue, licence, cancelled, modelling,
  travelled. A value an outside data schema defines keeps its own spelling (the basemap
  class `neighbourhood`).
- Say what the thing does, in the words its user would use. No buzzwords (seamless,
  robust, powerful, leverage, unlock, empower), no "Explore ..." openers, no rhetorical
  questions, no lists of three for rhythm.
- Short sentences. No em dashes in screen text; a period or a colon reads better.
- A wording pass over an existing app is a UI change: show each change as before and
  after, and apply only what the user approves.

## Personal projects only

Everything in this workspace is the owner's personal work. No employer or client names,
data, designs or code, in any file, comment, sample or commit message. Build from public
documentation, open-source libraries and the owner's own repos in this workspace. If
asked to use a private work repository as a reference, do not open its source; say why.

## Before writing code

- Look for what is already there before writing something new: in the repo, and in
  Isovell for reading map files, cutting tiles and measuring
  (`../Isovell/docs/capabilities.md` lists what it can do).
- Use an established library when one does the job. A new dependency needs a reason in
  the commit message.
- What only one app needs stays in that app. Code moves to Isovell when a second app
  needs the same thing.
- Follow the names and folders the repo already uses.
- A change comes with a test of what it changes.
- Keep the limits a repo's `CLAUDE.md` records: what a file's own HTML may show, how
  large a file may be, what was measured. Change one only when asked.
- Say what failed and what was not checked. Do not leave either out of a report.

## Working rules

- Isovell, Isovell Construct, Mapvane, Gradvane, Terravane, Portfolio Map, Overture Explorer and
  Prospect Atlas use `dev` for finished changes and `main` for production releases. Commit small, tested changes to `dev`. For work that spans several
  commits, branch from `dev` using names like `feat/layer-summary`, `fix/legend`
  or `docs/release-guide`. Commit locally on that branch, test, then merge into
  `dev` and push `dev`. Publishing the short-lived branch is optional.
- Stage on the Dell, not on Cloudflare. A change goes in this order: checks on this
  computer, a push to `dev`, a look at the Dell's build, a merge into `main`, then
  production. Do not deploy a commit to production that has not been on `dev`. Do not
  upload a preview version to Cloudflare to try a change.
- Run checks locally. The Dell checks new `dev` revisions of Mapvane, Gradvane, Portfolio Map,
  Overture Explorer, Prospect Atlas and Isovell Construct and serves the latest passing build of each app
  privately over Tailscale. Look at a change there before asking to release it. The Dell does
  not run a browser check, so run the app's own one locally first.
  Keep GitHub-hosted CI and automatic Cloudflare preview builds off for these projects.
- When the owner asks to release, merge the ready batch into `main` and push it.
  Portfolio Map deploys from that push. For Mapvane, Gradvane, Overture Explorer and
  Prospect Atlas, build the released commit locally and deploy with Wrangler.
- Terravane has no site yet, and the Dell does not check it. Run its checks on this
  computer, the browser check too. Its data files are not in its repo: its README says
  which files the page reads. Putting it online, or on the Dell, is the owner's call.
- Isovell has no site and nothing to deploy. Run its tests on this computer. The Dell
  checks its new `dev` revisions too: the tests, the linter, the native build and the
  WebAssembly build. It serves one page that names the revision that passed. It does
  not run the comparison with the KMZ Viewer parser (`node bench/run.mjs`).
  A change in Isovell reaches an app as a packed engine version: Isovell's
  `tools/pack-engine.sh` makes the archive, the commit is tagged `engine-v<version>`,
  and the app keeps the archive in its own repo. An app gets a newer engine only when
  someone puts one in it, as a tested change of its own.
- Only push repositories included in the request. In repositories that have not
  adopted this workflow, commit and push only when asked.
- Before saying something works, run it: type check, tests, build, then look at it in
  the browser.
- Static apps use a relative base path, so one build runs at a domain root or a sub-path.
- A public repo is read by strangers: nothing private, no local paths that reveal more
  than a folder name.
