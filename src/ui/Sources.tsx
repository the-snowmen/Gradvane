import type { ReactNode } from 'react'

import { SOURCES, type Source } from '../lib/sources'

const MAP = {
  tiles: 'https://openfreemap.org/',
  font: 'https://github.com/hyperknot/openfreemap/blob/main/LICENSE.md#fonts',
  format: 'https://www.openmaptiles.org/',
  schema: 'https://openmaptiles.org/docs/schema/',
  design: 'https://creativecommons.org/licenses/by/4.0/',
  data: 'https://www.openstreetmap.org/copyright',
  license: 'https://opendatacommons.org/licenses/odbl/1-0/',
  insets: 'https://catalog.data.gov/dataset/2024-cartographic-boundary-file-shp-state-and-equivalent-entities-for-united-states-1-5000-ba7db',
}

export const Out = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer">
    {children}
  </a>
)

const cc0 = <Out href="https://creativecommons.org/publicdomain/zero/1.0/">CC0 1.0</Out>
const lettering = <Out href={MAP.font}>Noto Sans</Out>
const contributors = <Out href={MAP.data}>OpenStreetMap contributors</Out>
const databaseLicense = <Out href={MAP.license}><span className="license-name">Open Database License 1.0</span></Out>
const designLicense = <Out href={MAP.design}><span className="license-name">CC BY 4.0</span></Out>

function Entry({ source, links, children }: { source: Source; links?: ReactNode; children: ReactNode }) {
  return (
    <div className="source">
      <b><Out href={source.href}>{source.name}</Out></b>
      <span>{source.by} · {source.release}{links}</span>
      {children}
    </div>
  )
}

export function DataSources() {
  return (
    <>
      <Entry source={SOURCES.scorecard}>
        <p>
          For bachelor’s programs, Gradvane shows median earnings one and four years after graduation, plus median federal student debt among borrowers.
          It groups some related majors and links those figures to each college’s location, admission rate, tuition and net price.
        </p>
        <small>
          <Out href="https://catalog.data.gov/dataset/college-scorecard">Data.gov</Out> lists College Scorecard under{' '}
          <Out href="https://opendefinition.org/licenses/cc-by/">Creative Commons Attribution (CC BY)</Out>.
        </small>
      </Entry>
      <Entry source={SOURCES.survey}>
        <p>
          Gradvane estimates median annual earnings for workers ages 24 to 28 whose highest degree is a bachelor’s.
          It reports results nationwide and by the state where people work.
          If a major’s sample is too small or its estimate too uncertain, Gradvane names the broader field it uses or omits the estimate.
        </p>
        <small>
          <Out href="https://catalog.data.gov/dataset/2024-american-community-survey-5-year-estimates-public-use-microdata-sample">Data.gov</Out> lists the Census Bureau’s sample under {cc0}.
        </small>
      </Entry>
      <Entry
        source={SOURCES.prices}
        links={<> · <Out href="https://www.bea.gov/news/2026/real-personal-consumption-expenditures-state-and-real-personal-income-state-2024">February 19, 2026 release</Out></>}
      >
        <p>
          The US average is 100. An index of 95 means prices were 5% below average.
          Gradvane uses each state’s index to show what median earnings would buy at average US prices. Metro prices appear separately.
        </p>
        <small>
          BEA revised its 2024 figures in December 2026. Gradvane uses the February release to keep earlier comparisons consistent.{' '}
          <Out href="https://www.bea.gov/help/faq/145">BEA’s reuse policy</Out> places its published information in the public domain unless otherwise noted.
        </small>
      </Entry>
      <Entry
        source={SOURCES.geography}
        links={
          <>
            {' · '}<Out href="https://www.census.gov/geographies/mapping-files/time-series/geo/tiger-line-file.2024.html">2024 TIGER/Line boundaries</Out>
            {' · '}<Out href="https://www.census.gov/geographies/reference-files/time-series/geo/relationship-files.2020.html">2020 county relationships</Out>
          </>
        }
      >
        <p>
          Gradvane uses one point per town or ZIP code area to measure straight-line distances to colleges and look up metro prices.
          Because towns and ZIP code areas can cross metro boundaries, the match is approximate.
          Some ZIP codes have no <Out href="https://www.census.gov/programs-surveys/geography/guidance/geo-areas/zctas.html">matching Census area</Out>.
        </p>
        <small>
          Gradvane also adapted Census boundaries for the Alaska, Hawaii and Puerto Rico maps. Data.gov lists the{' '}
          <Out href="https://catalog.data.gov/dataset/tiger-line-shapefile-2024-nation-u-s-core-based-statistical-areas">metro</Out> and <Out href={MAP.insets}>state</Out> boundary files under {cc0}.
        </small>
      </Entry>
      <div className="source">
        <b><Out href={MAP.tiles}>The map</Out></b>
        <span><Out href={MAP.tiles}>OpenFreeMap</Out> · <Out href={MAP.format}>© OpenMapTiles</Out></span>
        <p>Gradvane draws the map using tiles and the {lettering} font from OpenFreeMap. Dots mark colleges, and a dashed circle shows your search area.</p>
        <small>The <Out href={MAP.schema}>OpenMapTiles schema</Out> defines the map layers. Its design is licensed under {designLicense}.</small>
        <small>Map data © {contributors} · {databaseLicense}</small>
        <small>Tile requests show OpenFreeMap which area you’re viewing. <Out href="https://openfreemap.org/tos/">Service terms</Out> · <Out href="https://openfreemap.org/privacy/">Privacy policy</Out></small>
      </div>
    </>
  )
}

export function MapCredits() {
  return (
    <>
      <h3>Map</h3>
      <p>
        MapLibre GL JS draws the map using tiles and the {lettering} font from <Out href={MAP.tiles}>OpenFreeMap</Out>.
        The tiles include data from {contributors} under the {databaseLicense}.
      </p>
      <p>
        Gradvane styles seven <Out href={MAP.format}>OpenMapTiles</Out> layers, including roads, waterways and place names.
        It adds the college dots and dashed search circle.
      </p>
      <p className="rights">
        <Out href={MAP.schema}>Schema design</Out>{' '}
        <Out href="https://github.com/openmaptiles/openmaptiles/blob/master/LICENSE.md">© 2024 MapTiler.com &amp; OpenMapTiles contributors</Out> · {designLicense}
      </p>
      <p>
        Gradvane simplified the US Census Bureau’s <Out href={MAP.insets}>2024 cartographic boundaries</Out> for the inset maps of Alaska, Hawaii and Puerto Rico.
        Each inset has its own scale.
      </p>
    </>
  )
}
