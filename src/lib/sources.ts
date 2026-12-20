// Keep the four data sources in step with public/data/manifest.json.
// OpenFreeMap serves the basemap separately as the user explores.
export interface Source {
  name: string
  by: string
  release: string
  href: string
  /** The inputs in pipeline/config.py that belong to this entry. */
  keys: readonly string[]
}

export const SOURCES = {
  scorecard: {
    name: 'College Scorecard',
    by: 'US Department of Education',
    release: 'October 2026 (fields of study) · November 2026 (colleges and work location)',
    href: 'https://collegescorecard.ed.gov/data/',
    keys: ['programs', 'schools', 'work_location'],
  },
  survey: {
    name: 'American Community Survey (ACS)',
    by: 'US Census Bureau',
    release: '2020–2024 five-year Public Use Microdata Sample (PUMS)',
    href: 'https://www.census.gov/programs-surveys/acs/microdata/access.2024.html',
    keys: ['people'],
  },
  prices: {
    name: 'Regional Price Parities',
    by: 'US Bureau of Economic Analysis',
    release: '2024 prices',
    href: 'https://www.bea.gov/data/prices-inflation/regional-price-parities-state-and-metro-area',
    keys: ['prices', 'area_prices'],
  },
  geography: {
    name: 'Places, ZIP code areas and metro boundaries',
    by: 'US Census Bureau',
    release: '2025 Gazetteer',
    href: 'https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.2025.html',
    keys: ['towns', 'zips', 'area_outlines', 'zip_counties'],
  },
} satisfies Record<string, Source>

// The credit in a saved CSV must continue to point at this build’s notes after the next release.
export const NOTES_URL = 'https://gradvane.mikehuang.dev/downloads/2026-12-20-r2/SOURCES.txt'
