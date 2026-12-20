# The data

The Python pipeline builds `public/data/` from ten inputs. The Gazetteer contributes
two files. The three small inset maps use a separate Census file for drawing.
See [Rebuild the data](#rebuild-the-data) for the setup steps and checks.

| Source | What it gives |
|---|---|
| College Scorecard, by field of study (October 2026), US Department of Education | Median pay 1 and 4 years after a bachelor's degree, and median federal debt, for each school and major |
| College Scorecard, historical fields of study (November 2026 archive) | Counts of working graduates and those working in state, four years after graduation |
| College Scorecard, schools (November 2026), US Department of Education | Where a school is, the share of applicants it admits, its tuition, its net price, what its graduates owe and how many finish |
| American Community Survey public use sample, 2020 to 2024, US Census Bureau: the files of the 50 states and DC | Pay of graduates aged 24 to 28 who work in each state |
| Regional price parities by state (2024), US Bureau of Economic Analysis | Each state's price level, with the US at 100 |
| Regional price parities by metropolitan area (2024), US Bureau of Economic Analysis | The price level of each of the 387 metro areas |
| [2024 TIGER/Line Core Based Statistical Areas](https://www.census.gov/geographies/mapping-files/time-series/geo/tiger-line-file.2024.html), US Census Bureau | Which metro boundary contains each place or ZIP code area’s representative point |
| Gazetteer (2025), US Census Bureau: places, and ZIP code areas | Where towns and ZIP codes are |
| ZIP code areas and their counties (2020), US Census Bureau | The state of each ZIP code |

| File | What is in it |
|---|---|
| `majors.json` | 348 majors with names, federal families, search terms, US median pay, ranges, typical pay by admission rate, one-year and four-year reporting counts and lists of unavailable figures |
| `majors/<id>.json` | One row for each school that teaches the major, with its pay and the debt of the major's graduates there |
| `schools.json` | 2,142 schools with federal reporting group (OPEID6), place, admission rate, public or private control, six-year graduation rate, search alias, campus count, major count, majors with four-year pay and a US median (`compared`), and how many exceed it (`above`) |
| `schools/<id>.json` | One row for each major a school teaches, with how many graduates its pay is for, the campuses that share the school's figures, what a year costs there, and its shares of students with a Pell grant and with a federal loan, for its page |
| `costs.json` | Tuition in and out of state, net price overall and for five income ranges, and debt for all majors at each school. Loaded on demand for the list, filters, map and cost chart |
| `states.json` | The price level of each state |
| `areas.json` | The price level of each metro area, and the states it reaches into. Loaded with the first state |
| `us.json` | Pay of young graduates in all states together, by major and by group of majors. Loaded with the first state |
| `work/<state>.json` | Pay of young graduates who work in the state, by major. Loaded for the state a search starts from |
| `towns.json` | 32,125 towns a search can start from, each with its metro area. Loaded when the field is first used |
| `zips/<digit>.json` | 33,791 ZIP codes, by first digit |
| `manifest.json` | Sources with their checksums, the rules used, and counts |

The folder is 8.4 MB. The first screen loads about 100 KB of it, packed. Every pay figure is in 2024 dollars.

## The download tables

The same run writes six CSV files to `public/downloads/<release>/`, and
`public/downloads/latest.json`, which names the release and gives each file's rows, size,
checksum and columns. The same index lists the size and checksum of the [source notes](../public/downloads/2026-12-20/SOURCES.txt).
Gradvane retains the 2024 state and metro prices published on February 19, 2026. BEA
revised its current series on December 10. The pinned archive matches the original files.

| Table | Rows |
|---|---|
| `colleges.csv` | 2,142, one per college |
| `majors.csv` | 348, one per major, with its federal codes |
| `program_earnings.csv` | 53,264, one per college and major: pay, the count of graduates, the share who work in state and debt |
| `state_field_earnings.csv` | 2,786 state and national estimates by major or broader field |
| `state_prices.csv` | 438, one per state or metro area |
| `college_costs.csv` | 2,142, one per college: tuition, net price, debt and the share who finish |

- Missing figures are blank. For earnings four years after graduation, `earnings_note`
  explains the gap. For median debt, `debt_note` does the same. The value `privacy` means
  the source withheld the figure, and `not available` means the source had no figure.
- The build compares every cell of every table with the files the page reads, and stops when
  one differs.
- `RELEASE` in `pipeline/config.py` names the release. Change it when a source or a rule
  changes, so an older release keeps its address. Write `public/downloads/<release>/SOURCES.txt`
  for the new inputs before building. The pipeline checks the notes and copies them into
  alternate output folders. Update the dated credit in `src/lib/sources.ts` for CSV exports.
- The records of people from the Census sample are not offered. The Census Bureau offers them.

## What to know about the figures

- College Scorecard pay covers graduates who had federal aid, work, and are not in school.
  They may work anywhere. The source adds noise to it for privacy.
- The school page reports a lower bound for undergraduate aid in 2024–25.
  It takes the larger of the Pell and federal loan shares and rounds down to a
  whole percent because the groups can overlap. The share of graduates whose
  earnings are measured is unknown. Both shares are available at 2,136 schools.
- The [Scorecard cohort map](https://collegescorecard.ed.gov/files/CollegeScorecardDataDictionary.xlsx)
  dates tuition to 2025–26, net price and cost before grants to 2024–25 and
  admission rates to fall 2024. Program debt pools the 2022–23 and 2023–24
  classes. Institutional debt pools fiscal years 2024 and 2025.
- The figures for 1 and 4 years out are different classes, so the gap is not a raise.
- For each missing earnings figure, the pipeline checks the source for that year.
  `PS` means withheld for privacy. The `unavailable.year1` and `unavailable.year4`
  lists contain IDs of programs whose missing median has another source code.
  A school absent from the major's file has no program record.
  22,820 of 53,264 rows have pay 4 years out.
  Another 2,785 rows report first-year pay only. In total 25,605 rows have at least
  one figure and 18,637 have both. The graduate count belongs to the four-year group.
- Campuses under one federal ID share one figure for each major. 323 of the 2,142 schools
  belong to multi-campus groups, the largest with 31 campuses. The group size
  does not establish which campuses contributed graduates to an individual field.
- The count of graduates behind a figure is not a sample size, and the source adds noise to it.
- Tuition and fees are the published price of a year, before aid. 2,048 of the 2,142 schools
  have it. Net price is what a year cost full-time, first-year students with federal aid after
  grants, with housing, food and books. At a public school it counts in-state students only.
  2,016 schools have one, and 2,017 have it for at least one band of family income. A band
  the source holds back says "Not shown" on a school page and "Not reported" in comparisons.
  An income-specific search leaves this price empty. The overall average remains separate.
- School type uses `CONTROL`. Private includes both nonprofit and for-profit schools.
  `C150_4` gives the share of first-time, full-time students finishing within six years.
  A school's `.edu` domain from `INSTURL` supplies a search alias when available.
- Debt is for the whole degree, where tuition, net price and pay are for one year. It is the
  median of what graduates who took federal student loans borrowed at that school, as the
  College Scorecard's documentation defines it: the loans added up to the day they left, with
  no interest. It leaves out private loans, loans parents took, Perkins loans and loans from an
  earlier school. Graduates who did not borrow are not counted. The page says "borrowed", not
  "owe", for that reason. 1,910 schools have a figure, and 20,310 of the 53,264 rows have one
  for the major. Tuition, net price and debt show to the dollar. Net prices below
  zero display as $0 when grants exceed costs.
- The count of majors above the US median takes only majors that show pay 4 years out and
  have a US median for the major. A major at the median is not above it. 1,755 of the 2,142
  schools have a major to compare, from 1 to 90 of them, so a count says little where few
  were compared. It does not show that the school is the reason.
- Online-only schools and programs are left out.
- The share working in state uses the 2014–15 and 2015–16 graduating classes,
  measured in 2019 and 2020. Four-year earnings use the 2017–18 and 2018–19
  classes, measured in 2022 and 2023. See the [Scorecard cohort map](https://collegescorecard.ed.gov/files/CollegeScorecardDataDictionary.xlsx),
  sheet `FieldOfStudy_Cohort_Map`, cells K130, K131 and K142.
  In `FieldOfStudyData1819_1920_PP.csv` both employment counts cover the same
  classes. Match UNITID, OPEID6, CIPCODE and CREDLEV. Divide EARN_IN_STATE_4YR
  by EARN_COUNT_WNE_4YR from that file and round to a whole percent. Leave
  missing matches, missing counts, zero denominators and impossible ratios blank.
  A shared percentage describes the reporting group and may span several states.
- For a search total, count each published four-year graduate count once per
  OPEID6 and CIP code among the campuses in view. Join `colleges.csv` to
  `program_earnings.csv` by UNITID to reproduce it. The resulting count can
  include graduates from branches outside the radius. It counts programs and
  cannot identify individuals across different fields.
- Pay of young graduates who work in a state counts people whose job is in the state,
  wherever they live, so it includes people who drive in from the next state. They have a
  bachelor's degree and no more, are not in school, and are 24 to 28 years old.
- The 51 files hold 2,670 figures: 729 for a major's own field, and 1,941 for its group of
  majors. California has a figure for 94 majors and Wisconsin for 74. Alaska and Wyoming
  have none. The territories
  are not in the files.
- A figure needs 30 people and a 90% margin of error
  within 15% of the median. A major that misses gets the figure of its group of majors,
  marked as such, or none. The range that half of them earn is left out when either end
  has a margin over 20%. A margin of 0 fails both rules: it means the people around that
  point report the same rounded pay, so the margin could not be measured.
- The 90% margins use the [Census replicate method](https://www2.census.gov/programs-surveys/acs/tech_docs/pums/accuracy/2020_2024AccuracyPUMS.pdf#page=13)
  with all 80 signed replicate weights. Because the national sample includes
  the state, each replicate compares its state and US medians for the same
  population. For each replicate, subtract the full-sample difference from
  the replicate difference. Sum the squared deviations, multiply by 4/80,
  take the square root and multiply by 1.645. The resulting dollar margin
  is in `difference_margin`. The state card reports a direction only when the
  absolute gap exceeds that margin and the percentage rounds to a nonzero value.
- The [Census degree categories](https://api.census.gov/data/2024/acs/acs5/pums/variables/FOD1P.json)
  can cover several majors. The state card and `census_field` identify the population
  actually measured. Of 348 search majors, 101 have a Census mapping and 247 have
  none. If a sample meets the size rule but fails the precision test, the file
  lists the state in `uncertain` when no usable fallback exists.
- The US median on a school chart is the College Scorecard graduate median for
  the reported field and year. For example, the four-year accounting benchmark
  is $76,194. The state card’s “all states” estimate comes from the Census sample.
- Gradvane checks each Gazetteer point against the detailed 2024 TIGER/Line boundaries
  before rounding coordinates. It matches 16,809 places and 18,581 ZIP Code Tabulation
  Areas to a metro. A place or ZIP code area can cross a boundary, so a single point gives
  an approximate match. For areas spanning states, the largest land share determines the state.
  The card shows metro prices alongside the state’s figures. For example, it might say
  "In the La Crosse area prices are about 8% below." The area is called by the first city of
  its name. Pay is of the whole state, so only the state's prices turn it into what it buys.
  A place outside every metro area gets the state's sentence alone.
- The link keeps the code of the place's metro area (`area=29100`), so opening a link reads
  no list of towns. A link without it, or with an area that does not reach into the place's
  state, shows the state's prices alone.
- The range across schools uses the schools' own medians 4 years out: the lowest, the
  highest and approximate 10th and 90th percentiles. The app counts all reporting
  schools within those inclusive bounds, including ties. A major needs 10 schools
  with four-year pay. There are 173 such majors.
- Typical pay by admission rate is the median of the colleges' own medians, in the 50
  states and DC. It uses four groups when each has 10 colleges, else two, else none. It
  does not show that a college is the reason for its graduates' pay.

## Majors with more than one code

Schools file the same degree under different federal codes. UW-Madison's computing degrees
are under "Computer and Information Sciences, General", not "Computer Science". So 12
majors read more than one code. `pipeline/majors.py` holds the table, the rule for putting
codes together, and the ones that were looked at and kept apart. Each school is listed
once, under the code the major is named for when that has pay, and the row keeps the code
its figure came from. For each program, the national
benchmark uses the same credential level, four-digit CIP and year as the selected row.
The data build checks that every published national value agrees within the code
and year. The program table includes both benchmarks. For merged majors the
summary table leaves both national medians blank and the search chart omits
the common reference line. The school page uses `schoolCodes` and `byCode` to
look up each benchmark. Above-median counts compare full dollars. A displayed
tie can occur when an actual difference rounds away.

## Rebuild the data

The repository includes the JSON and CSV files you need to
[run the app](../README.md#getting-started). Rebuild in a clean checkout because
the pipeline replaces `public/data/` and writes to `public/downloads/`.

### Prepare the Census sample

The pipeline has been tested with Python 3.12. From the repository root,
create a virtual environment (macOS or Linux).

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r pipeline/requirements.txt
```

Download the 51 person-level ZIP files for the 50 states and DC from the
[Census Bureau’s 2020–2024 ACS five-year sample](https://www2.census.gov/programs-surveys/acs/data/pums/2024/5-Year/).
Put the `csv_p??.zip` files (such as `csv_pwi.zip`) in one folder outside the
repository. Leave them zipped. Skip `csv_pus.zip` (national) and `csv_ppr.zip`
(Puerto Rico). The 51 files total about 2.3 GB. The extractor also accepts one
Parquet file per state and DC with the same column names.

Replace the example path below with your folder. Run this once **before**
`pipeline.build`.

```sh
.venv/bin/python -m pipeline.people /path/to/acs-folder
```

The [extractor](../pipeline/people.py) writes 195,239 records to
`pipeline/.cache/people_2024.csv.gz` (about 16 MB). Keep the sample and
working files out of Git. If you already have this extract, skip the download
and extraction. The build checks the uncompressed rows against the checksum
in [the source configuration](../pipeline/config.py).

### Build and test

```sh
.venv/bin/python -m pipeline.build
.venv/bin/python -m pytest
```

The first build downloads about 660 MB of other inputs into `pipeline/.cache/`.
DuckDB uses its spatial extension to match towns and ZIP code areas to metros.
The build stops on a checksum mismatch or a failed output check. See
[the manifest](../public/data/manifest.json) for the input versions, counts
and DuckDB version used for this release.

[Revision 2](../public/downloads/2026-12-20-r2/SOURCES.txt) matches program
benchmarks, uses paired state comparisons, identifies the Census fields and
exports completion rates independently of cost availability.

The [December 20, 2026 release](../public/downloads/2026-12-20/SOURCES.txt)
corrects the earlier releases’ work-location percentages and adds OPEID6 to
the college table. Earnings and the campus rows are unchanged.

The December 17, 2026 release uses the archived February BEA price files.
The new Census TIGER/Line boundaries match 18 more places and 23 more ZIP
code areas to a metro. The six CSV tables are unchanged. Compare the
[December 9 notes](../public/downloads/2026-12-09/SOURCES.txt) and
[December 17 notes](../public/downloads/2026-12-17/SOURCES.txt).
