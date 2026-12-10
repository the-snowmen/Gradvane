# Gradvane

Pick a major and see which colleges in the US teach it and what their graduates earn. Add
a place, and the list narrows to the colleges near it.

The map and the list show the same schools, colored by median pay 4 years after a bachelor's
degree. A sentence says where 8 of 10 schools are. A second view compares pay with the share
of applicants each US college admits. Each school has a page with all its majors, beside the
US median and the range across schools. A card shows what graduates aged 24 to 28 who work
in the place's state earn, beside the same people in the whole US.

It is a static page. What a person types stays in the page: towns and ZIP codes are found in
files that come with it. The only other site it calls is OpenFreeMap, for the base map.

## Run it

Needs Node 22.

```sh
npm install
npm run dev        # http://localhost:5184
```

Checks:

```sh
npm run typecheck
npm run lint
npm test
npm run build && npm run smoke   # drives the installed Chrome, saves screenshots in scripts/out/
npm run smoke -- theme phone     # only the passes named: desktop, phone, whole, all, notes, theme, fold, rare, trouble, sizes
```

A shared link shows `public/share.jpg`: the map of every school that teaches accounting, in
its pay colors, with the name and the page's description. `index.html` names it, with the
live address in full, as sites need. `npm run build && npm run share` draws it again from the
app; do that when the look of the map or those words change, and build once more after it.

## How the app works

| Where | What |
|---|---|
| `src/data/` | Reads the files in `public/data/` |
| `src/lib/` | Search, distances, the order of the list, color ranges, scales, sentences and the address, with their tests |
| `src/map/` | The base map, the circle and schools drawn over it, and the menu to move the place to a spot |
| `src/ui/` | The search fields, the list with its chart, the line of pay in the state, the admission chart, a school's page, the panel's heading and last line |

- A search matches the starts of words in a major's everyday name, other common words and
  the federal names. When nothing matches, a typing mistake is allowed.
- A major in the menu names its federal family: music is in "Visual and performing arts".
  The families are the first two digits of the federal codes. Their names are short ones
  written for Gradvane ("Business" for "Business, management, marketing, and related support
  services"), in `pipeline/majors.py`. Typing a family's name finds its majors, after the majors that have the words in a name of
  their own. A major that joins codes of two families takes the family of the code it is
  named for.
- The page opens on every school in the US, with schools that show no pay hidden. A place
  narrows it to 100 miles around it, and the distance slider goes from 25 to 300 miles. The
  slider's last stop, or clearing the place, goes back to the whole US. Pay in one state says
  little beside a school in another, so the whole US has no state card.
- Distances are in a straight line. With fewer than 5 schools showing pay, the list offers
  the shortest longer distance that has 5.
- The field over the list finds a school by its name or town, or a state. A state narrows
  the list, and its schools stand out on the map. A school in the list is marked; any other
  opens on its own page.
- Every pay figure is a median: half earn more and half earn less. A school's page shows,
  for each major, the US median and where 8 of 10 schools are. The source has no range of
  pay inside a school, so a range is always across schools.
- A pay figure says how many graduates it is for: all schools together over the list, one
  school in its tip, and each major on a school's page. Over the list and in the tip the count
  is rounded and called "about", because the source adds noise to it.
- A school that shares its figures with other campuses names them on its page. A closed
  campus is named too, and marked.
- Dots that would cover each other are moved apart, up to twice their own spacing. With a
  thousand schools this is worked out when the map stops zooming, not for every frame.
- Colors stand for four fixed pay ranges: under $50,000, $50,000 to $70,000, $70,000 to
  $90,000, and $90,000 or more. They are the same for every major and place, so a color
  always means the same pay. The figure as shown, rounded to $1,000, decides.
- Pressing a column's name sorts the list by it, and pressing it again turns the order
  around. Schools that show no pay come last in every order, and a check box hides them from
  the list and the map.
- On a phone the list is a sheet over the map. Halfway open it starts with the count and the
  pay in the state as a chip that opens the whole line, then the two views, a search button
  and Filter, then the schools. Filter opens a sheet of its own with the order and the switch
  that hides schools without pay. Lowered, the sheet shows the count and the key. The bar over
  the map has Change and one menu for the theme and the pages about the app.
- A right-click on the map, or a press and hold on a phone, offers to use that spot as the
  place. The spot takes the name of the nearest town, and the town's state decides the pay card.
  The list under the place field always ends with "Pick a spot on the map". It starts picking:
  a bar over the map says to click (or tap) and has Cancel, and a press of the map opens the
  same menu there, even over a school. A drag still moves the map, and Escape or Cancel stops.
  On a phone it closes the dialog and lowers the sheet first.
- On a wide screen a tip over the map says that a right-click does the same. Closed, it is gone
  for the rest of the visit (the browser tab) and comes back on the next, until a spot has been
  picked once, in any way.
- On a wide screen the panel runs down the left edge: 40% of the window, from 640 to 820
  pixels. A button in its heading hides it, and "Show list" over the map brings it back. The
  map keeps its circle in the part the panel leaves free, measured, not assumed.
- The theme button in the panel's heading offers Match this device, Light and Dark. Light or
  dark wins over the device's setting.
- The browser remembers three things, and nothing else: that a spot was picked once
  (`gradvane.map-tip`), that the tip was closed in this tab (the same key, kept for the tab
  only), and a theme of light or dark (`gradvane.theme`). Match this device forgets the theme.
- Over the list, three figures: how many schools teach the major, how many show pay, and about
  how many graduates the pay is for. Under them, one line of pay in the state: the state's
  figure for graduates from any school who work there, the figure for the same people in all
  states, and how they compare. "Details" opens the ranges, the number of people, what half
  earn and the prices. On a phone it is a chip, "WI $64k · all states $67k", that opens the line.
- On a screen 768 pixels wide or more, a chart over the list shows how the schools of the
  major spread. A bar counts the US schools whose median is in a range $5,000 wide, a line
  across the bars marks a round count of schools, and a dot is a school in the list, on two
  rows at most. Pointing at a bar says its range and its count. A switch takes it to pay 1
  year out, on the same scale, or to the admission rate, in bars 5 points wide, for the
  schools the admission view counts. With every school listed there are bars only. A button
  beside the switch hides the chart. It counts schools, not graduates: the source has one
  median for each school and major. Majors with fewer than 10 schools that show pay have no
  chart, and neither do all majors or a phone.
- In each row of the list, an open dot is pay 1 year out and a filled one pay 4 years out.
  The median of all US graduates is a dashed line, named over the scale. Pay in the state has
  no line in the rows: it counts other people, by where they work. The heads of the two pay
  columns carry the same dots, as the key. The row of heads is three lines of a heading tall,
  so it keeps its height when the last column changes.
- The admission view opens on three figures: typical pay where under 30% get in, where 75%
  or more get in, and how many colleges are counted. Every other group of colleges is
  shaded, the typical pay of a group is a heavy line across it, and both axes are named. The
  chart takes the keyboard: the arrow keys go through the colleges within the distance, left
  to right, Enter opens one and Escape lets go.
- A school's page says what a year costs in four figures: tuition for a student from the
  state and for one from outside it, the net price after grants, and what graduates borrowed
  over the whole degree. Both tuitions show, and the page never guesses which one a reader
  pays. "Details" says who each figure is for and opens the net price for five bands of family
  income. Debt has no ratio and no verdict. In each row of majors a gray band is where 8 of
  10 schools are, a black tick the US median and a dot this school; the key sits over the
  heading of the list.
- The last column of the list can show the share who work in state, the net price, the debt
  of the major's graduates at the school, the debt of all the school's graduates, or either
  tuition. The button beside its name opens
  the choices. The menu and a line over the heading say whether a figure is for a year or
  the whole degree. A phone keeps the share who work in state.
- The last line of the panel has three buttons. "About these figures" opens short notes. They
  start with whom each kind of figure counts, in bold: each school and All US graduates
  (College Scorecard), then, with a line of pay in a state, that state and all states (the
  Census survey), and that the two count different people. Then how to read pay, what the
  last column shows, and the sources. "Download CSV"
  saves the schools listed, in the order shown, as a file made in the browser. It has the
  columns on screen, then the school's federal ID, the major's federal code and the release of
  the data. A school's page has the same button for its majors. Figures in a file are as the
  source gives them, not rounded. "Copy link" copies the address, which holds what is shown.
- The Data page offers the whole tables as CSV files: every college and major, not only the
  ones a search lists. "Columns" opens what each column means.
- "All majors" is the first choice in the Bachelor's major field, shown when the field is cleared or
  "all" is typed. It lists every school near the place, or in the whole US, whatever it
  teaches. In place of pay each school shows how many of its majors have a higher median 4
  years out than the US median for the same major ("52 of 70"), the same count its own
  page opens with, and a bar as long as its count of majors with earnings. The dots on the
  map are plain. There is no admission view and no card of pay in the state, and the last
  column shows a figure of the whole school: the net price, the debt of all graduates, or
  a tuition. The address keeps it as `major=all`.
- What is on the screen is kept in the address, so a link opens the same view.
- About, Data and Credits open in the panel from the button with three dots in its heading, or over the map
  on a phone. Data lists each source with its release and its terms; a test compares it with
  `manifest.json`.

## The data

A Python pipeline run offline turns eight public sources into small JSON files in
`public/data/`.

| Source | What it gives |
|---|---|
| College Scorecard, by field of study (October 2026), US Department of Education | Median pay 1 and 4 years after a bachelor's degree, and median federal debt, for each school and major |
| College Scorecard, schools (November 2026), US Department of Education | Where a school is, the share of applicants it admits, its tuition, its net price, what its graduates owe and how many finish |
| American Community Survey public use sample, 2020 to 2024, US Census Bureau: the files of the 50 states and DC | Pay of graduates aged 24 to 28 who work in each state |
| Regional price parities by state (2024), US Bureau of Economic Analysis | Each state's price level, with the US at 100 |
| Regional price parities by metropolitan area (2024), US Bureau of Economic Analysis | The price level of each of the 387 metro areas |
| Outlines of metropolitan areas, 1:500,000 (2024), US Census Bureau | Which metro area a town or a ZIP code is in |
| Gazetteer (2025), US Census Bureau: places, and ZIP code areas | Where towns and ZIP codes are |
| ZIP code areas and their counties (2020), US Census Bureau | The state of each ZIP code |

| File | What is in it |
|---|---|
| `majors.json` | 348 majors: name, federal family, other words to search for, US median pay, the range across schools, typical pay by admission rate |
| `majors/<id>.json` | One row for each school that teaches the major, with its pay and the debt of the major's graduates there |
| `schools.json` | 2,142 schools: place, admission rate, how many campuses share its figures, how many majors it teaches, how many of those show pay and have a US median (`compared`), and how many of those are above it (`above`) |
| `schools/<id>.json` | One row for each major a school teaches, with how many graduates its pay is for, the campuses that share the school's figures, what a year costs there, and its shares of students with a Pell grant and with a federal loan, for its page |
| `costs.json` | Tuition in and out of state, the net price and the debt of all graduates of each school. Loaded when the list's last column first shows one of them |
| `states.json` | The price level of each state |
| `areas.json` | The price level of each metro area, and the states it reaches into. Loaded with the first state |
| `us.json` | Pay of young graduates in all states together, by major and by group of majors. Loaded with the first state |
| `work/<state>.json` | Pay of young graduates who work in the state, by major. Loaded for the state a search starts from |
| `towns.json` | 32,125 towns a search can start from, each with its metro area. Loaded when the field is first used |
| `zips/<digit>.json` | 33,791 ZIP codes, by first digit |
| `manifest.json` | Sources with their checksums, the rules used, and counts |

The folder is 8.1 MB. The first screen loads about 100 KB of it, packed. Every pay figure is in 2024 dollars.

### The download tables

The same run writes six CSV files to `public/downloads/<release>/`, and
`public/downloads/latest.json`, which names the release and gives each file's rows, size,
checksum and columns. The Data page reads `latest.json`, so it cannot fall behind the files.

| Table | Rows |
|---|---|
| `colleges.csv` | 2,142, one per college |
| `majors.csv` | 348, one per major, with its federal codes |
| `program_earnings.csv` | 53,264, one per college and major: pay, the count of graduates, the share who work in state and debt |
| `state_field_earnings.csv` | 2,786, one per state and major, and for all states together |
| `state_prices.csv` | 438, one per state or metro area |
| `college_costs.csv` | 2,142, one per college: tuition, net price, debt and the share who finish |

- A figure a source holds back is an empty cell, never 0. Beside pay and debt a column says
  why: `privacy` when the source holds it back, `not available` when it has none.
- The build compares every cell of every table with the files the page reads, and stops when
  one differs.
- `RELEASE` in `pipeline/config.py` names the release. Change it when a source or a rule
  changes, so an older release keeps its address.
- The records of people from the Census sample are not offered. The Census Bureau offers them.

### What to know about the figures

- College Scorecard pay covers graduates who had federal aid, work, and are not in school.
  They may work anywhere. The source adds noise to it for privacy.
- Federal aid is a Pell grant or a federal loan, so graduates who paid without one are not
  counted. A school's page says how many of its students the pay could count: the larger of
  its shares of undergraduates with a Pell grant and with a federal loan, as "at least", since
  the source has no share with either. These are undergraduates in one year, not the graduates
  the pay is for. 2,136 of the 2,142 schools have both shares. The page does not say whether
  leaving the others out raises or lowers pay: that is not measured here.
- The figures for 1 and 4 years out are different classes, so the gap is not a raise.
- A school with too few graduates has no figure. 22,820 of 53,264 rows have pay 4 years out.
- Campuses under one federal ID share one figure for each major. 323 of the 2,142 schools
  share theirs, the largest group with 31 campuses.
- The count of graduates behind a figure is not a sample size, and the source adds noise to it.
- Tuition and fees are the published price of a year, before aid. 2,048 of the 2,142 schools
  have it. Net price is what a year cost full-time, first-year students with federal aid after
  grants, with housing, food and books. At a public school it counts in-state students only.
  2,016 schools have one, and 2,017 have it for at least one band of family income. A band
  the source holds back says "Not shown".
- Debt is for the whole degree, where tuition, net price and pay are for one year. It is the
  median of what graduates who took federal student loans borrowed at that school, as the
  College Scorecard's documentation defines it: the loans added up to the day they left, with
  no interest. It leaves out private loans, loans parents took, Perkins loans and loans from an
  earlier school. Graduates who did not borrow are not counted. The page says "borrowed", not
  "owe", for that reason. 1,910 schools have a figure, and 20,310 of the 53,264 rows have one
  for the major. Tuition shows to the dollar, net price and debt to the nearest $100.
- The count of majors above the US median takes only majors that show pay 4 years out and
  have a US median for the major. A major at the median is not above it. 1,755 of the 2,142
  schools have a major to compare, from 1 to 90 of them, so a count says little where few
  were compared. It does not show that the school is the reason.
- Online-only schools and programs are left out.
- The share who work in the school's state is capped at 100%. The noise can push it over.
- Pay of young graduates who work in a state counts people whose job is in the state,
  wherever they live, so it includes people who drive in from the next state. They have a
  bachelor's degree and no more, are not in school, and are 24 to 28 years old.
- The 51 files hold 2,670 figures: 729 for a major's own field, and 1,941 for its group of
  majors. California has a figure for 94 majors and Wisconsin for 74. Alaska and Wyoming
  have none, and the app says that the sample has too few people there. The territories
  are not in the files.
- A figure needs 30 people and a 90% margin of error
  within 15% of the median. A major that misses gets the figure of its group of majors,
  marked as such, or none. The range that half of them earn is left out when either end
  has a margin over 20%. A margin of 0 fails both rules: it means the people around that
  point report the same rounded pay, so the margin could not be measured.
- The Census file has no margin of error column. The pipeline works it out from the file's
  80 replicate weights, by the Census Bureau's method, at 90% confidence. The card says it as
  the range it gives: "likely between $60,000 and $68,000".
- The all-states figure on the card is for the same people as the state's: the same major or group
  of majors, ages and rules, in all 50 states and DC together. The card calls the state higher
  or lower only when the difference is larger than the two margins of error taken together
  (the square root of the sum of their squares). Otherwise it says "No clear
  difference", which is the case for 6 of 10 figures of a major's own field.
- The mark on the list's scale is another measure: College Scorecard's national median of the
  major's graduates, 4 years out (1 year out on the chart's switch). It counts each graduate,
  so it is not the middle school: for accounting it is $76,194, while the middle of the 828
  programs' own medians is about $72,500. It is named "All US graduates", and the card's figure
  "all states", so neither is read as the other.
- A town or a ZIP code is in the metro area whose outline holds its point: 16,791 towns and
  18,558 ZIP codes are in one. The card then adds the area's price level after the state's:
  "In the La Crosse area prices are about 8% below." The area is called by the first city of
  its name. Pay is of the whole state, so only the state's prices turn it into what it buys.
  A place outside every metro area gets the state's sentence alone.
- The link keeps the code of the place's metro area (`area=29100`), so opening a link reads
  no list of towns. A link without it, or with an area that does not reach into the place's
  state, shows the state's prices alone.
- The range across schools uses the schools' own medians 4 years out: the lowest, the
  highest, and the two that leave out a tenth of the schools at each end. A major needs 10
  schools with pay for it; 173 have that.
- Typical pay by admission rate is the median of the colleges' own medians, in the 50
  states and DC. It uses four groups when each has 10 colleges, else two, else none. It
  does not show that a college is the reason for its graduates' pay.

### Majors with more than one code

Schools file the same degree under different federal codes. UW-Madison's computing degrees
are under "Computer and Information Sciences, General", not "Computer Science". So 12
majors read more than one code. `pipeline/majors.py` holds the table, the rule for putting
codes together, and the ones that were looked at and kept apart. Each school is listed
once, under the code the major is named for when that has pay, and the row keeps the code
its figure came from. The US median is the one of the code the major is named for.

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

The build stops if a downloaded file is not the one the tests were written for, or if a
check on its own output fails. The same sources give the same bytes. The tests compare the
files with figures worked out separately before the pipeline was written.

## Deploy

Finished changes go to the `dev` branch, and `main` holds what is released. Run the checks
on the computer the change is made on, before a push to `dev` and again before a release:
the ones under "Run it", and `.venv/bin/python -m pytest` when pipeline files changed.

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

## Colors and fonts

`src/styles/tokens.css` is a copy of the design tokens shared with the owner's other apps. Do
not edit the copy: change the Drafting Table's file, commit it there, then run
`npm run tokens`. The page uses the Gradvane-only grays (`--gv-*`), one font (`--gv-sans`,
IBM Plex Sans) and four steps of one violet for pay (`--pay-1` to `--pay-4`). Buttons and
marks of the place are ink, so color always means pay. `tokens.test.ts` checks that text
reads at 4.5:1 and pay dots at 3:1 in both themes.

## Licenses

Code: MIT, see `LICENSE`. The source data is published by US federal agencies. Fonts: the page
is set in IBM Plex Sans; Inter and Fraunces come with the shared tokens and are not used. All
three are under the SIL Open Font License 1.1, which is next to each file in
`src/styles/fonts/` or in the shared Drafting Table. The MIT license does not cover the name
Gradvane or its icon: see `TRADEMARK.md`.
