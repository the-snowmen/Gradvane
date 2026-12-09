// Where the figures and the map come from, for the Data page. A test checks the releases
// against public/data/manifest.json, so a new release of a source cannot leave this behind.

export interface Source {
  name: string
  /** Who publishes it. */
  by: string
  release: string
  /** What the app takes from it. */
  gives: string
  terms: string
  /** The source's own page. */
  href: string
  /** The sources of pipeline/config.py that this one stands for. Empty for what the pipeline does not read. */
  keys: readonly string[]
}

const FEDERAL = 'A US government work, free to use.'

export const SOURCES: readonly Source[] = [
  {
    name: 'College Scorecard',
    by: 'US Department of Education',
    release: 'October and November 2026',
    gives: 'Pay by school and major, where a school is, and the share of applicants it admits.',
    terms: 'Open, with credit (CC BY, as listed on data.gov).',
    href: 'https://collegescorecard.ed.gov/data/',
    keys: ['programs', 'schools'],
  },
  {
    name: 'American Community Survey, public use sample',
    by: 'US Census Bureau',
    release: '2020 to 2024',
    gives: 'Pay of graduates aged 24 to 28 who work in each state.',
    terms: `${FEDERAL} The figures are Gradvane’s own calculation, not the Census Bureau’s.`,
    href: 'https://www.census.gov/programs-surveys/acs/microdata.html',
    keys: ['people'],
  },
  {
    name: 'Regional price parities',
    by: 'US Bureau of Economic Analysis',
    release: '2024',
    gives: 'The price level of each state and metro area.',
    terms: 'Public domain.',
    href: 'https://www.bea.gov/data/prices-inflation/regional-price-parities-state-and-metro-area',
    keys: ['prices', 'area_prices'],
  },
  {
    name: 'Gazetteer, metro area outlines, ZIP code areas',
    by: 'US Census Bureau',
    release: '2025, 2024 and 2020',
    gives: 'Where towns and ZIP codes are, and the metro area each is in.',
    terms: FEDERAL,
    href: 'https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.html',
    keys: ['towns', 'zips', 'area_outlines', 'zip_counties'],
  },
  {
    name: 'Classification of Instructional Programs',
    by: 'National Center for Education Statistics',
    release: '2020',
    gives: 'The federal family each major belongs to.',
    terms: FEDERAL,
    href: 'https://nces.ed.gov/ipeds/cipcode/',
    keys: ['families'],
  },
  {
    name: 'The map',
    by: 'OpenStreetMap contributors, OpenMapTiles, OpenFreeMap',
    release: 'current',
    gives: 'Roads, water, borders and place names.',
    terms: 'Open Database License. Credit is required and is shown on the map.',
    href: 'https://www.openstreetmap.org/copyright',
    keys: [],
  },
]
