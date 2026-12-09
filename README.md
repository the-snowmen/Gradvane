# Gradvane

Pick a major and a place, and see which colleges near it teach the major and what their
graduates earn.

**The app is not built yet.** This repo holds the data and the pipeline that makes it.

## The data

A Python pipeline run offline turns four public files into small JSON files in
`public/data/`. The app will be static files that read them, with no server.

| Source | What it gives |
|---|---|
| College Scorecard, by field of study (October 2026), US Department of Education | Median pay 1 and 4 years after a bachelor's degree, for each school and major |
| College Scorecard, schools (November 2026), US Department of Education | Where a school is, and the share of applicants it admits |
| American Community Survey public use sample, Wisconsin, 2020 to 2024, US Census Bureau | Pay of graduates aged 24 to 28 who live and work in Wisconsin |
| Regional price parities by state (2024), US Bureau of Economic Analysis | Each state's price level, with the US at 100 |

| File | What is in it |
|---|---|
| `majors.json` | 348 majors: name, other words to search for, US median pay, pay of young graduates by state, typical pay by admission rate |
| `majors/<id>.json` | One row for each school that teaches the major |
| `schools.json` | 2,142 schools: place, admission rate, and how many campuses share its figures |
| `states.json` | The price level of each state |
| `manifest.json` | Sources with their checksums, the rules used, and counts |

The folder is 2.3 MB. Every pay figure is in 2024 dollars.

### What to know about the figures

- College Scorecard pay covers graduates who had federal aid, work, and are not in school.
  They may work anywhere. The source adds noise to it for privacy.
- The figures for 1 and 4 years out are different classes, so the gap is not a raise.
- A school with too few graduates has no figure. 22,820 of 53,264 rows have pay 4 years out.
- Campuses under one federal ID share one figure for each major.
- Online-only schools and programs are left out.
- The share who work in the school's state is capped at 100%. The noise can push it over.
- Pay of young graduates who work in a state needs 30 people and a 90% margin of error
  within 15% of the median. A major that misses gets the figure of its group of majors,
  marked as such, or none. The range that half of them earn is left out when either end
  has a margin over 20%.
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
`pipeline/.cache/`.

```sh
python3 -m venv .venv
.venv/bin/pip install -r pipeline/requirements.txt
.venv/bin/python -m pipeline.build
.venv/bin/python -m pytest
```

The build stops if a downloaded file is not the one the tests were written for, or if a
check on its own output fails. The same sources give the same bytes. The tests compare the
files with figures worked out separately before the pipeline was written.

## Colors and fonts

`src/styles/` is a copy of the design tokens shared with the owner's other apps. Do not
edit the copy.

## Licenses

Code: MIT, see `LICENSE`. The source data is published by US federal agencies. Fonts: Inter
and Fraunces, both under the SIL Open Font License 1.1.
