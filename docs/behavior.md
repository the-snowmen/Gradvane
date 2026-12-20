# How the app behaves

Start with the [Madison example](../README.md#try-it-near-madison-wisconsin) or jump to
[filters](#filters-and-costs), [charts](#charts), [comparisons](#favorites-and-comparisons)
or [downloads](#downloads-and-credits).

| Where | What |
|---|---|
| `src/data/` | Reads the files in `public/data/` |
| `src/lib/` | Search, distances, the order of the list, color ranges, scales, sentences and the address, with their tests |
| `src/map/` | The base map, the circle and schools drawn over it, and the menu to move the place to a spot |
| `src/ui/` | The search fields, the list with its chart, the line of pay in the state, the admission chart, a school's page, the panel's heading and last line |

## Explore schools

Choose a major and enter a town or ZIP code. To find a school in the results,
try its full name, city or an abbreviation such as UCLA, MIT or NYU.

- A search matches the starts of words in a major's everyday name, other common words and
  the federal names. When nothing matches, a typing mistake is allowed.
- A major in the menu names its federal family: music is in "Visual and performing arts".
  The families are the first two digits of the federal codes. Their names are short ones
  written for Gradvane ("Business" for "Business, management, marketing, and related support
  services"), in `pipeline/majors.py`. Typing a family's name finds its majors, after the majors that have the words in a name of
  their own. A major that joins codes of two families takes the family of the code it is
  named for.
- "All majors" is the first choice in the Bachelor's major field, shown when the field is cleared or
  "all" is typed. It lists every school near the place, or in the whole US, whatever it
  teaches. In place of pay each school shows how many of its majors have a higher median 4
  years out than the US median for the same major ("53 of 70"), the same count its own
  page opens with, and a bar as long as its count of majors with earnings. The dots on the
  map start out plain. Both charts and the card of pay in the state are hidden. The last
  column shows a figure of the whole school: the net price, the debt of all graduates, or
  a tuition. The address keeps it as `major=all`.
- The page opens on every school in the US, with schools that show no pay hidden. A place
  narrows it to 100 miles around it, and the distance slider goes from 25 to 300 miles. The
  slider's last stop, or clearing the place, goes back to the whole US. Pay in one state says
  little beside a school in another, so the whole US has no state card. At the last stop
  the address still holds the place for a return to a shorter distance. The list shows
  states, and the CSV omits miles.
- Distances are in a straight line. With fewer than 5 schools showing pay, the list offers
  the shortest longer distance that has 5. The offer counts only schools in the selected
  state. A pay range, school filter or cost limit suppresses this offer. An empty list has its own
  suggestions instead.
- The field over the list finds a school by its name or town, or a state. A state narrows
  the list and its schools stand out on the map. In the whole US the map zooms to the
  state's matching schools. With a place, the search circle stays in view. A school in
  the list is marked without clearing the state. The state preview counts schools that
  match the radius, price and pay filters out of all schools with data in that state.
  It previews replacing any previously selected state. The school search ranks an
  exact official name first, then familiar names and school domain abbreviations,
  followed by prefix matches and towns. A typographical match is a fallback.
- A school outside the results shows why it was excluded. Review the changes needed to
  include it, cancel or open the school page and keep the search intact. Only confirmed
  changes remove filters. Selecting the same major on that page keeps its pay range,
  while choosing a different major resets the range. A school without data for the
  selected major opens its page.
- An empty search offers up to three ways to bring back schools with the fewest filter
  changes. Counts reflect the results after each change. Expanding distance uses the
  nearest useful slider stop and preserves the current setting for missing earnings.
  When only one budget limit blocks a school with a known price, the first button
  offers the smallest increase that admits a match, with the school and exact amount.

## Reading the map

Select the title of the map key to switch between earnings, net price, tuition,
debt and admission rate. On a phone, use **Filter** or lower the list to see the key.

- Every pay figure is a median: half earn more and half earn less. A school's page shows,
  for each major, the matching US median and the approximate 10th to 90th percentile range. The source has no range of
  pay inside a school, so a range is always across schools.
- The graduate counts apply to four-year pay. The list counts each federal reporting group once per field, even when multiple campuses match. They appear for all schools together over the list, one
  school in its tip, and each major on a school's page. Over the list and in the tip the count
  is rounded and called "about", because the source adds noise to it.
- A school names the other campuses in its federal reporting group. Each program can draw from a different subset. A closed
  campus is named too, and marked.
- Dots that would cover each other are moved apart, up to twice their own spacing. With a
  thousand schools this is worked out when the map stops zooming, not for every frame.
- Violet stands for four fixed pay ranges, under $50,000, $50,000 to $70,000, $70,000 to
  $90,000, and $90,000 or more. They are the same for every major and place, so a color
  always means the same pay. The figure as shown, rounded to $1,000, decides.
  Press a range in the key to filter the list, map and CSV. Press it again to clear it.
  The summary keeps the counts for the search area and a separate line counts matches
  in the range. The admission view keeps its national comparison.
- Net price, tuition, school-wide federal debt and admission rate use a blue scale,
  with a small gray dot for unknown values. The displayed figure determines the color.
  Changing the metric leaves the list columns, sort order, pay range and
  "Hide schools without pay" setting alone.
- Map credits link to OpenFreeMap, OpenMapTiles and OpenStreetMap. On small screens
  the credits start open. Panning can fold them. The information button reopens them.
- Alaska, Hawaii and Puerto Rico appear as clickable insets on the national map
  when there are matches, on phones when the sheet is lowered. Choosing an inset
  applies the same state filter as the finder. Each inset uses a local projection
  and its own scale. To rebuild the bundled paths from the
  [Census 2024 state boundaries at 1:5 million](https://www2.census.gov/geo/tiger/GENZ2024/shp/cb_2024_us_state_5m.zip),
  run `.venv/bin/python scripts/insets.py path/to/cb_2024_us_state_5m.zip`.

## Filters and costs

Open **Filters** (**Filter** on phones). Use **Income & costs** to set a price or
debt limit and **School type & rates** to choose public or private schools,
an admission range or a minimum six-year graduation rate.

- On desktop, **Filters** opens the editor from the same row as school search and
  the checkbox for hiding schools without figures. That row stays above the results,
  including when the list is empty. Active choices sit directly below it. With three
  or more choices, the button shows their count. Scroll within the choices to see
  any beyond the first two lines. When filters narrow the list, the count compares
  matches with all schools for the selected major
  within the radius and chosen state. Income alone changes prices and leaves the
  school count unchanged. A chosen state shows reporting coverage separately. Each limit has
  its own remove button. The nationwide default of hiding schools without figures
  appears as an active filter. "Clear all" includes those schools and keeps the
  major, location, radius, sort order, comparison and map metric.
  On phones, swipe the filters sideways to see more. When the sheet is lowered,
  tap the filter count to raise it and see the filters.
- The filter dialog groups **Income & costs** and **School type & rates** side by
  side. On phones, tap either heading to expand its controls. Each heading counts
  the active settings in that group, including a selected income range. Clearing
  cost limits keeps the income range and school filters. Clearing school type and
  rates keeps the income range and cost limits.
- Cost limits apply together and include the upper bound. They use the original dollar
  amounts displayed to the dollar. A school must report every figure with an active limit.
  The area counts stay visible, with a separate count for the filtered list. A failed
  cost request offers a retry and withholds results that require the missing data.
- School filters apply across the list, finder, map, cost chart and CSV. A shared
  link can set `sector` to public or private. Admission limits `admit_min` and `admit_max` use the full published percentage,
  as do chart groups and map colors. The `grad_min` filter uses the displayed whole percentage. Missing rates
  exclude a school only when the corresponding filter is active.
- Family income is a private tab setting. The chosen net price applies across search,
  filters, sorting, the net-price map, chart and comparisons. The list displays it
  under the school name if another figure occupies the last column. A missing price
  stays missing. The browser CSV uses `net_price_selected_income` without naming the range.
  Reloading the page or clearing all filters returns to all incomes.

Net price is an annual average after grants for first-year, full-time students
with federal aid. For public schools it covers in-state students. See
[the data notes](data.md#what-to-know-about-the-figures) for limits on comparisons.

## Map and list controls

- Pressing a column's name sorts the list by it, and pressing it again turns the order
  around. Schools missing a value in that column come last in either direction.
  The check box can hide schools without pay from the list and map.
- On a phone the list is a sheet over the map. Halfway open it starts with the count and the
  pay in the state as a chip that opens the whole line, then the three views, a search button
  and Filter, then the schools. Filter holds the order, the figure below each name, a pay
  range for a single major, map colors, cost limits and the switch to hide schools without figures. Lowered, the
  sheet shows the count and the key. The major in the header opens the major field.
  "Add a town" opens the place field and "Edit search" shows all search settings. The
  menu above the map offers sharing, downloads, favorites, theme and the pages about the app.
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
  pixels by default. When space allows, drag its edge or focus it and use the arrow keys
  to resize. Double-click or press Enter to reset the width. A button in the heading hides
  the panel and "Show list" over the map brings it back. The map fits the space left
  beside the panel as the window changes. After panning or zooming, "Reset map view"
  returns to the search area.
- The theme button in the panel's heading offers Match this device, Light and Dark. Light or
  dark wins over the device's setting.
- The GitHub icon beside the theme button opens Gradvane's source code in a new tab.
  On a phone, choose "View on GitHub" below Favorites in the menu above the map.
- Local and session storage hold three preferences. They record whether a spot was picked
  (`gradvane.map-tip`), that the tip was closed in this tab (the same key, kept for the tab
  only), and a theme of light or dark (`gradvane.theme`). Match this device forgets the theme.

## Reading the results

- Over the list, three figures: how many schools teach the major, how many show pay, and about
  how many graduates the four-year figures cover. Under them, one line of pay in the state: the state's
  figure for graduates from any school who work there, the figure for the same people in all
  states, and how they compare. "Details" opens the ranges, the number of people, what half
  earn and the prices. On a phone it is a chip, "WI $64k · all states $67k", that opens the line.
- On a screen 768 pixels wide or more, a chart over the list shows how the schools of the
  major spread. A bar counts the US schools whose median is in a range $5,000 wide, a line
  across the bars marks a round count of schools, and a dot is a school in the list, on two
  rows at most. Pointing at a bar says its range and its count. A switch takes it to pay 1
  year out, on the same scale, or to the admission rate, in bars 5 points wide, for the
  schools the admission view counts. With every school listed there are bars only. A button
  beside the switch hides the chart. It starts collapsed at heights of 700 pixels or less.
  The bars count schools because the source has one median for each school and major.
  The distribution chart needs at least 10 schools with four-year pay. It is hidden for
  All majors, empty results and phones.
- The two pay figures are independent in list rows, school pages, comparisons and CSVs.
  "Reported pay only" includes either year. The pay range filter and violet map colors
  always use year four. A gray map dot can still have a first-year figure.
- In each row of the list, an open dot is pay 1 year out and a filled one pay 4 years out.
  A dashed line marks the national graduate median for a single federal field. Pay in the state has
  no line in the rows: it counts other people, by where they work. The heads of the two pay
  columns carry the same dots, as the key. The row of heads is three lines of a heading tall,
  so it keeps its height when the last column changes.

## Charts

Open **Cost vs earnings** (**Cost vs pay** on phones) to compare earnings one
or four years after graduation with annual net price, in-state tuition,
out-of-state tuition or borrowing over the whole degree.

- Cost vs earnings (`view=cost`) plots the schools in the current search with both
  figures. Choose net price, either tuition or degree debt for the major or school
  with `cost`. The default is four years, except when a major reports only first-year
  earnings. `earnings=1` or `earnings=4` requests a specific year.
  Single-code searches show the US median for the selected field and year. The chart and
  map share the selected school and filters. The arrow keys move by cost, Enter
  selects, and Escape clears the selection. A tap near several dots opens a chooser
  with the schools and their figures. Large groups have a search box. Zoom with
  plus and minus, pan by dragging or using Shift and the arrow keys, and reset with
  0 or **Reset**. **Download CSV** includes all pairs in the current search,
  sorted by cost, even those outside the zoomed view.
- The admission view opens on three figures: typical pay where under 30% get in, where 75%
  or more get in, and how many colleges are counted. Every other group of colleges is
  shaded, the typical pay of a group is a heavy line across it, and both axes are named. The
  chart takes the keyboard: the arrow keys go through the colleges within the distance, left
  to right, Enter opens one and Escape lets go.

## School details

- A school's page says what a year costs in four figures: tuition for a student from the
  state and for one from outside it, the net price after grants, and what graduates borrowed
  over the whole degree. Both tuitions show, and the page never guesses which one a reader
  pays. "Details" says who each figure is for and opens the net price for five bands of family
  income. Debt has no ratio and no verdict. In each row of majors a gray band spans the approximate 10th to 90th percentiles across schools. A black tick marks the US median for the reported code and a dot marks the school.
- The last column of the list can show the share who worked in state in 2019 and 2020, the net price, the debt
  of the major's graduates at the school, the debt of all the school's graduates, or either
  tuition. The button beside its name opens
  the choices. The menu and a line over the heading say whether a figure is for a year or
  the whole degree. The phone shows this figure below the school name. A pending cost
  file pauses the CSV download. If it fails, the schools stay visible with a retry button.

## Favorites and comparisons

Select the heart in the heading or **Favorites** in the phone menu. To compare
schools directly from the results, choose **Add to compare** under each school,
then press **Compare**. Use **Copy link** to share the comparison. Favorites stay
in your browser.

- The heart on a selected row or school page saves or removes a school. The Favorites
  dialog lists schools across searches. Local storage keeps the IDs under
  `gradvane.favorites` and changes sync between tabs. If storage is unavailable,
  favorites last until reload and the page shows a warning. Favorites also lets a reader
  choose two to four schools, including existing comparison schools from other searches.
  Only pressing Compare puts the chosen IDs into the address.
- Hearts show favorites and diamonds show schools in the comparison. A school can
  have both marks. The marks follow map movement, zoom and filters.
- The comparison keeps up to four schools in selection order as the search changes.
  It uses the current major, distinguishes withheld pay from unavailable pay and
  shows the difference between the displayed school and US medians.
  Under All majors it shows counts instead of pay. The address holds
  the selected IDs in `compare` and opens the table with `table=open`. Choosing a family
  income range adds a highlighted row for annual net price alongside the schoolwide
  average. A missing income band says "Not reported". The income range stays out of
  the address and browser storage.
- On a school page, "Compare majors" opens a table of up to four majors in selection
  order. `majors` in the link holds their IDs. Only programs listed by that school
  can be selected. The school's file supplies independent pay figures and four-year
  counts. Each major's file adds degree debt and the share working in state. A failed
  file can be retried without clearing the other figures.

## Downloads and credits

On a phone, open the menu above the map for **Download CSV** and **Copy link**.

- The last line of the panel has three buttons. "About these figures" opens short notes. They
  start with whom each kind of figure counts, in bold: each school and the US median
  (College Scorecard), then, with a line of pay in a state, that state and all states (the
  Census survey), and that the two count different people. Then how to read pay, what the
  last column shows, and the sources. "Download CSV"
  saves the schools listed, in the order shown, as a file made in the browser. It has the
  columns on screen, the school’s federal ID and the major’s federal code. The `source`
  field credits the US Department of Education, names the College Scorecard releases,
  identifies Gradvane’s adaptation and links to the dated source notes.
  A school’s page has the same button for its majors. Figures in a file are as the
  source gives them, not rounded. "Copy link" copies the address, which holds what is shown.
- The Data page offers the whole tables as CSV files: every college and major, not only the
  ones a search lists. "Columns" opens what each column means. The links below the files
  open the source notes and SHA-256 checksums for that release.
- Credits lists the map providers and the terms for the map design and data. Under
  "Built with", expand any of the three entries for software and font notices.
- About, Data and Credits open in the panel from the button with three dots in its heading, or over the map
  on a phone. Data lists each source with its release and terms. Tests compare these with
  `manifest.json`.

## Shared links

- Shared links include the state filter (`state`), pay range (`pay`), map metric
  (`map`) and cost limits (`net`, `tuition_in`, `tuition_out`, `debt_all`). Opening a school
  or the information pages adds a browser history entry. Returning to the list restores
  its scroll position and selected row. Editing filters updates the current entry. If the
  clipboard is unavailable, "Copy link" opens a field for manual copying.
