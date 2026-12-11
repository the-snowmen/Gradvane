# How the app behaves

What each part of the page does, and why. The README has the short version.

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
