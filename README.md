# Gradvane

Pick a major and see which US colleges teach it and what their graduates earn. Add a place,
and the list narrows to the colleges near it.

Live at [gradvane.mikehuang.dev](https://gradvane.mikehuang.dev).

![A map of the United States with a dot for each college that teaches accounting, colored by what its graduates earn.](public/share.jpg)

Tiles by [OpenFreeMap](https://openfreemap.org/) · Schema [© OpenMapTiles](https://openmaptiles.org/) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)) · Data from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) ([ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/))

The list shows median pay 1 and 4 years after a bachelor's degree whenever either figure
is available. The map colors schools by four-year pay. Two charts compare earnings
with costs or admission rates. Each school has a page with all its majors and what a
year there costs. A card shows what
graduates aged 24 to 28 who work in the place's state earn, beside the same people in the
whole US.

Gradvane is a static site. You can use it without an account or API key.

Gradvane searches towns and ZIP codes in your browser. It loads map tiles and lettering
from [OpenFreeMap](https://openfreemap.org/). Tile requests reveal the part of the map
you’re viewing. See OpenFreeMap’s [terms](https://openfreemap.org/tos/) and
[privacy policy](https://openfreemap.org/privacy/).

The hosted site also loads [Cloudflare Web Analytics](https://developers.cloudflare.com/web-analytics/get-started/).

### Explore schools

Choose a metric from the title of the map key to switch between pay, net price,
tuition, debt and admission rate. On a phone, use **Filter** or lower the list to
see the key. The national map has separate maps for Alaska, Hawaii and Puerto Rico
when those regions have matching schools. Choose one to zoom in and see its schools.

On desktop, **Filters**, school search and the checkbox for schools without pay
share a row above the results. Your choices appear directly below. When they
narrow the list, you can see how many schools match. Press a choice to remove it, or
**Clear all** to see every school for your major and search area, including schools
without reported earnings. Search for a state to see both the matching count and
the total. Choose a filtered school to see why it's missing. You can review the
changes needed to include it or open its page with your filters intact. When a search
has no matches, suggested changes show how many schools each would bring back.

Search by full name, city or a familiar abbreviation such as UCLA, MIT or NYU.
Open **Filters** (**Filter** on phones). Under **Income & costs**, choose a family income range or
set a maximum annual net price, tuition or federal debt. Under **School type & rates**,
choose public or private schools, an admission rate range and a minimum six-year
graduation rate. On phones, tap either heading to expand it. A school must report
each figure you limit. If no schools match, Gradvane can suggest the smallest price
increase that would bring one into reach.

**Family income** changes the net price used in results, sorting, limits, the map,
the cost chart and school comparisons. When the last column shows another figure,
the selected price appears under each school's name. These are annual averages after grants for
first-year, full-time students with federal aid. Public schools count in-state
students only. Your aid may differ. The income range stays in this tab until you
reload. Shared links open with all incomes. A CSV of income-specific prices uses
the column `net_price_selected_income` and omits the range.

### Cost vs earnings

Choose a major and open **Cost vs earnings** (**Cost vs pay** on phones). Switch
between median earnings 1 and 4 years after graduation, then choose annual net price,
in-state tuition, out-of-state tuition or federal borrowing for the whole degree.
The chart opens on the first year for majors that only report that year.
Each dot is a school with both figures. The dashed line shows the US median for the
chosen year when available. Tap a dot, or use the arrow keys and Enter to select a
school. If dots overlap, choose a school from the list or zoom in on the group.
Use **+** and **−** to zoom, drag to pan and press **Reset** to start over.
With the chart focused, Shift and the arrow keys pan and 0 resets the zoom.
**Download CSV** includes every school with both figures in order of cost,
including schools outside the zoomed view.

### Favorites

Press the heart on a selected row or school page to save a favorite in this browser.
Open the heart in the heading or **Favorites** in the phone menu to revisit a school
across searches. Choose two to four schools in Favorites to compare them directly.
The favorites list stays out of shared links. A heart marks favorites on the map
and charts. A diamond marks schools in the comparison.

### Compare schools

Select a school in the list or on the map, then choose **Add to compare** under its name.
Choose up to four schools and press **Compare** to see earnings, borrowing, costs and
admission rates side by side. **Copy link** in the comparison opens the same table for
someone else. The link includes the schools and the place you selected.

Choose **Family income** to see annual net prices for that range alongside the
overall averages. The same choice applies when you return to the list.

Select a pay range in the map key to narrow the results. On a phone, **Filter** also
lets you choose the figure under each school, such as net price or tuition. The menu
above the map has **Download CSV** and **Copy link**.

### Compare majors at one school

Open a school and choose **Compare majors**. Add up to four majors to see their
one-year and four-year earnings, US medians, borrowing, graduate counts and shares
working in the school's state. **Copy link** keeps the school and chosen majors.
The two earnings years represent different graduating classes.

## Run it on your computer

Needs Node 22 and git. The data is in the repo, so nothing else is needed.

```sh
git clone https://github.com/the-snowmen/Gradvane.git
cd Gradvane
npm install
npm run dev
```

Then open http://localhost:5184.

To try the build the live site uses, run `npm run build && npm run preview` and open
http://localhost:4184.

## Host your own copy

`npm run build` writes the whole site to `dist/` as static files. Any static host can serve
that folder: a web server, GitHub Pages, Netlify or Cloudflare. The build uses relative
paths, so it works at a domain root or under a sub-path. What the page shows is kept after
the `#` in the address, so the host needs no rewrite rules.

In a copy of your own:

- Give it another name and icon, as `TRADEMARK.md` asks.
- `index.html` names the live address in its `og:` tags, which sites read to draw a shared
  link. Put your own address there and in `src/share.test.ts`, or remove the tags and that
  test.
- The `source` column in app exports links to permanent notes for that release. If you
  change the data, update `NOTES_URL` in `src/lib/sources.ts` to point to your own notes.
- `wrangler.jsonc` is the owner's Cloudflare setup. Change its name and route, or delete it
  if you host elsewhere.

## How it is built

| Where | What |
|---|---|
| `pipeline/` | Python and DuckDB. Builds small JSON files from nine public inputs |
| `public/data/` | 8.3 MB of JSON, with about 100 KB loaded on the first screen |
| `public/downloads/` | Six CSV tables and dated source notes for each release |
| `src/` | React and TypeScript. MapLibre GL draws the map |

The figures come from the US Department of Education (College Scorecard), the US Census
Bureau (American Community Survey) and the US Bureau of Economic Analysis (price levels).
A few things to know when reading them:

- Every pay figure is a median: half earn more and half earn less.
- College Scorecard pay counts only graduates who had federal aid. The source adds noise to
  it for privacy, and a school with too few graduates has no figure.
- Pay in a state counts people whose job is in the state, aged 24 to 28, with a bachelor's
  degree and no more. A figure needs 30 people and a narrow enough margin of error. A major
  that misses gets the figure of its group of majors, marked as such, or none.
- The app does not rank colleges, and does not say a college causes its graduates' pay.

[docs/data.md](docs/data.md) lists every source, file, rule and count.
[docs/behavior.md](docs/behavior.md) says what each part of the page does.

## Rebuild the data

Needs Python (tested with 3.12). The first run downloads about 100 MB into
`pipeline/.cache/`. It also has DuckDB install its `spatial` extension, which finds the
metro area that holds each town's point.

```sh
python3 -m venv .venv
.venv/bin/pip install -r pipeline/requirements.txt
.venv/bin/python -m pipeline.build
.venv/bin/python -m pytest
```

The Census sample is the exception: 51 zips, 2.3 GB, too large to read on every build.
`pipeline/people.py` reads them once and writes the 195,239 people the figures use to
`pipeline/.cache/people_2024.csv.gz` (16 MB). Download the zips of the 50 states and DC
from the [source's folder](https://www2.census.gov/programs-surveys/acs/data/pums/2024/5-Year/)
(`csv_pak.zip` to `csv_pwy.zip`) and run it on their folder. It also reads Parquet files
made from them with the same column names. The build checks the rows against a checksum
in `pipeline/config.py`.

```sh
.venv/bin/python -m pipeline.people FOLDER
```

For the release dated December 17, 2026, the pipeline uses the archived February BEA
price files to reproduce the published figures. The new Census TIGER/Line boundaries
match 18 more places and 23 more ZIP code areas to a metro. The six CSV tables are
unchanged. Compare the [December 9 notes](public/downloads/2026-12-09/SOURCES.txt)
and the [December 17 notes](public/downloads/2026-12-17/SOURCES.txt).

The build stops if a downloaded file is not the one the tests were written for, or if a
check on its own output fails. The same sources give the same bytes. The tests compare the
files with figures worked out separately before the pipeline was written.

## Checks

```sh
npm run typecheck
npm run lint
npm test
npm run build && npm run smoke   # drives the installed Chrome, saves screenshots in scripts/out/
npm run smoke -- theme phone     # only the passes named: affordability, programs, zoom, discovery, saved, cost, filters, explore, desktop, phone, whole, all, notes, theme, fold, rare, trouble, sizes, navigation, comparison
```

A shared link shows `public/share.jpg`. When the map or description changes, run
`npm run build && npm run share` to redraw the image with its printed credits.
If the tile provider changes the attribution, the script stops for review.
Run `npm run build` again to include the new image in `dist/`.

How the owner releases the live site is in [docs/releasing.md](docs/releasing.md).

## Colors and fonts

`src/styles/tokens.css` is a copy of the design tokens shared with the owner's other apps,
which live in a private repo. The owner refreshes the copy with `npm run tokens`.
The page uses the Gradvane-only grays (`--gv-*`), one font
(`--gv-sans`, IBM Plex Sans) and four steps of one violet for pay (`--pay-1` to `--pay-4`).
Alternative map metrics use four blue steps from the shared map palette. `tokens.test.ts` checks
that text reads at 4.5:1 and pay dots at 3:1 in both themes.

## Licenses

Gradvane’s code is under the [MIT License](LICENSE). The [trademark terms](TRADEMARK.md)
cover the Gradvane name and icon. Each data provider and software project retains its own terms.

The app’s Credits page includes the [shared MIT license](src/ui/react-license.txt) for
React, React DOM and Scheduler, the [MapLibre GL JS and bundled software notices](public/maplibre-notices.txt)
and the [IBM Plex Sans notices and SIL Open Font License 1.1](public/ibm-plex-sans-OFL.txt).
The shared [font sources and licenses](src/styles/fonts/) also include Inter and Fraunces.
The production build ships only IBM Plex Sans for the interface.

### Map

The [OpenMapTiles schema](https://openmaptiles.org/docs/schema/) defines the map layers. Gradvane selects and styles the layers and adds the school markers and search circle. The schema design is [© 2024 MapTiler.com & OpenMapTiles contributors](https://github.com/openmaptiles/openmaptiles/blob/master/LICENSE.md) and licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

The basemap includes data from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Gradvane plots campus locations from College Scorecard. It calculates straight-line distances from the selected point to those campuses.

OpenFreeMap serves the basemap separately from Gradvane’s downloadable tables. See the Data page for the sources and terms of each table.
