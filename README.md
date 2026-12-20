# Gradvane

Pick a major and enter a US town or ZIP code. Gradvane maps nearby bachelor’s
programs and shows median earnings one and four years after graduation.

**[Open Gradvane](https://gradvane.mikehuang.dev/)** · [Read the case study](https://mikehuang.dev/projects/gradvane/) · Built by [Mike Debao Huang](https://mikehuang.dev/)

![Accounting programs within 100 miles of Madison, Wisconsin. Marquette University is selected in the list and on the map, with median earnings of $99,000 four years after graduation.](docs/accounting-madison.png)

Tiles by [OpenFreeMap](https://openfreemap.org/) · Schema [© OpenMapTiles](https://openmaptiles.org/) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)) · Data from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) ([ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/))

## Try it near Madison, Wisconsin

1. [Open the 75-mile search for accounting programs](https://gradvane.mikehuang.dev/#major=accounting&from=Madison%2C+WI&at=43.088%2C-89.43&area=31540&miles=75). The list shows **12 schools**.
2. Set **Distance** to **100 miles**. On a phone, tap **Edit search** to find the slider and **Close** to return to the list. You’ll see **25 schools**.
3. Select **Marquette University** in the list. At 76 miles from the search center, it sits just outside the original circle. Its accounting graduates earned a median of **$99,000** four years after graduation.

The list shows straight-line distance and rounds earnings to the nearest $1,000.
This example uses the [December 20, 2026 release, revision 2](public/downloads/2026-12-20-r2/SOURCES.txt).

## How it works

Even at 75 miles, Marquette’s record is already in your browser. The
[accounting file](public/data/majors/accounting.json) includes all 948 schools
in the dataset that offer the major.

I used [Python and DuckDB](pipeline/build.py) to filter College Scorecard records,
group related fields and write 53,264 college-major pairs to 348 JSON files. When you choose a major, the app
[loads its file](src/data/load.ts) and matches each row to a college by federal ID.

[TypeScript](src/lib/programs.ts) calculates the distance to each campus. Moving
the slider filters those rows in the browser. React updates the list and charts,
and [MapLibre GL JS](src/map/MapView.tsx) draws the matching schools on the map.

That lets me host Gradvane as static files. I rebuild them when the data changes.
The [app guide](docs/behavior.md) covers filters, comparisons, charts and CSV exports.

## Getting started

Install Git and Node.js 22. The repository includes the prepared data, so you can
run the app without Python, an account or an API key.

```sh
git clone https://github.com/the-snowmen/Gradvane.git
cd Gradvane
npm ci
npm run dev
```

Open [localhost:5184](http://localhost:5184/). The basemap needs an internet connection.

## Data and limitations

The US Department of Education’s **College Scorecard** reports earnings for
graduates who received federal aid, were working and were no longer enrolled.
The one-year and four-year medians cover different graduating classes. They
can’t tell you how much attending a school affected earnings. Gradvane excludes
online-only programs.

At 100 miles, the Madison results say **16 show pay**, but only **15 schools**
have a four-year median. Wisconsin Lutheran College has a first-year figure.
The Scorecard withholds its four-year figure for privacy, so its dot is gray
on the earnings map. Herzing’s Madison and Kenosha campuses share one
accounting record. Both appear on the map, and the graduate total counts
their shared group once.

**Work in state** uses earlier classes. It measures where graduates worked
four years after finishing, in 2019 and 2020. The earnings columns use
2022 and 2023 data. Shared figures can cover campuses in several states.

A search can include several federal fields. Each comparison uses the US
median for the field and degree that school reported. A combined search
has no single national reference line.

The state comparison uses the Census Bureau’s **American Community Survey**.
It groups graduates ages 24 to 28 by the state where they work, regardless of
where they studied. The **Bureau of Economic Analysis** supplies regional price
levels. All earnings are in 2024 dollars.

[Download the six CSV tables](https://gradvane.mikehuang.dev/#major=accounting&view=data) · [Sources and methods](docs/data.md) · [Rebuild the data](docs/data.md#rebuild-the-data)

### Map requests and privacy

Gradvane searches towns and ZIP codes in your browser. It loads map tiles and lettering
from [OpenFreeMap](https://openfreemap.org/). Tile requests reveal the part of the map
you’re viewing. See OpenFreeMap’s [terms](https://openfreemap.org/tos/) and
[privacy policy](https://openfreemap.org/privacy/).

The hosted site also loads [Cloudflare Web Analytics](https://developers.cloudflare.com/web-analytics/get-started/).

## Development

Run the checks from the repository root. The browser tests use an installed
copy of Google Chrome and save screenshots in `scripts/out/`.

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run smoke
```

For a shorter browser check, run `npm run smoke -- theme phone`.
The build writes static files to `dist/`. After the tests finish, run
`npm run preview` and open [localhost:4184](http://localhost:4184/).
The preview and browser tests use the same port.

For a bug report, use **Copy link** with a public location and describe what
you expected and what happened. For a code change, include a test that covers
it. If you change the pipeline, run the [Python checks](docs/data.md#rebuild-the-data) too.

[Host your own copy](docs/releasing.md#host-your-own-copy) · [Release guide](docs/releasing.md)

## Licenses

Gradvane’s code is under the [MIT License](LICENSE). The [trademark terms](TRADEMARK.md)
cover the Gradvane name and icon. Each data provider and software project retains its own terms.

The app’s [Credits page](https://gradvane.mikehuang.dev/#major=accounting&view=credits) includes the [shared MIT license](src/ui/react-license.txt) for
React, React DOM and Scheduler, the [MapLibre GL JS and bundled software notices](public/maplibre-notices.txt)
and the [IBM Plex Sans notices and SIL Open Font License 1.1](public/ibm-plex-sans-OFL.txt).
The shared [font sources and licenses](src/styles/fonts/) also include Inter and Fraunces.
The production build ships only IBM Plex Sans for the interface.

### Map

The [OpenMapTiles schema](https://openmaptiles.org/docs/schema/) defines the map layers. Gradvane selects and styles the layers and adds the school markers and search circle. The schema design is [© 2024 MapTiler.com & OpenMapTiles contributors](https://github.com/openmaptiles/openmaptiles/blob/master/LICENSE.md) and licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

The basemap includes data from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Gradvane plots campus locations from College Scorecard. It calculates straight-line distances from the selected point to those campuses.

OpenFreeMap serves the basemap separately from Gradvane’s downloadable tables. See the [Data page](https://gradvane.mikehuang.dev/#major=accounting&view=data) for the sources and terms of each table.
