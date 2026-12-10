import { Fragment, useEffect, useId, useState, type ReactNode } from 'react'

import { DOWNLOADS, loadDownloads } from '../data/load'
import type { DownloadTable, Downloads } from '../data/types'
import { releaseDay, sizeText } from '../lib/csv'
import { SOURCES } from '../lib/sources'

/** The pages about the app itself. Each opens in the panel, as a school's page does. */
export type Info = 'about' | 'data' | 'credits'

export const INFO: Readonly<Record<Info, string>> = { about: 'About', data: 'Data', credits: 'Credits' }
const TITLES: Readonly<Record<Info, string>> = { about: 'About Gradvane', data: 'Data', credits: 'Credits' }

export const isInfo = (view: string): view is Info => view in INFO

const Out = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer">
    {children}
  </a>
)

/** Links to the pages about the app, without the one that is open. */
export function InfoLinks({ on, onGo }: { on?: Info; onGo: (page: Info) => void }) {
  const others = (Object.keys(INFO) as Info[]).filter((page) => page !== on)
  return others.map((page, i) => (
    <Fragment key={page}>
      {i > 0 && ' · '}
      <button type="button" className="linkish" onClick={() => onGo(page)}>
        {INFO[page]}
      </button>
    </Fragment>
  ))
}

function About() {
  return (
    <>
      <p>
        Gradvane shows what graduates of each college earn, by major. Pick a major and a place. The list and the map show the colleges nearby and the median pay of their graduates 1 and 4 years
        after a bachelor’s degree.
      </p>
      <h3>What the figures are</h3>
      <p>Pay by college is from the College Scorecard of the US Department of Education. It counts graduates who had federal aid, wherever they work now.</p>
      <p>
        Tuition, net price and debt are from the College Scorecard too. Tuition and net price are for one year. Debt is for the whole degree: what a graduate who took federal student loans
        borrowed at that school. It leaves out private loans, loans parents took, loans from an earlier school and interest. Graduates who did not borrow are not counted.
      </p>
      <p>Pay in a state is from a Census Bureau sample of people aged 24 to 28 who work there. Price levels are from the Bureau of Economic Analysis.</p>
      <h3>What it does not say</h3>
      <p>It does not rank colleges. It does not say a college causes the pay. Who gets in and where graduates live matter too.</p>
      <h3>Who made it</h3>
      <p>
        Mike Debao Huang, a GIS engineer in Milwaukee. More work at <Out href="https://mikehuang.dev">mikehuang.dev</Out>.
      </p>
    </>
  )
}

function Data() {
  return (
    <>
      <p>Every figure comes from a public source. Gradvane works them into the files this page reads. The sources do not endorse it.</p>
      <Download />
      <h3>Sources</h3>
      {SOURCES.map((source) => (
        <div className="source" key={source.name}>
          <b>
            <Out href={source.href}>{source.name}</Out>
          </b>
          <span>
            {source.by} · {source.release}
          </span>
          <p>{source.gives}</p>
          <small>Terms: {source.terms}</small>
        </div>
      ))}
      <p>Gradvane’s own code is under the MIT License.</p>
    </>
  )
}

/** The whole tables as files: every college and major, not only what a search lists. */
function Download() {
  const [found, setFound] = useState<Downloads | 'failed' | null>(null)
  useEffect(() => {
    let gone = false
    loadDownloads().then(
      (latest) => !gone && setFound(latest),
      () => !gone && setFound('failed'),
    )
    return () => {
      gone = true
    }
  }, [])
  return (
    <>
      <h3>Download</h3>
      <p>Every college and major, not only the ones listed.</p>
      {found === null ? (
        <p className="dlnote" role="status">
          Loading the list of files.
        </p>
      ) : found === 'failed' ? (
        <p className="dlnote" role="alert">
          The list of files did not load. Check the connection and open this page again.
        </p>
      ) : (
        <>
          {found.tables.map((table) => (
            <DownloadRow key={table.id} table={table} />
          ))}
          <p className="dlnote">
            Release of {releaseDay(found.release)}. Free to use with credit to the sources below. A figure a source holds back is an empty cell with its reason. To check that a file
            you saved is complete and unchanged, compare its fingerprint.{' '}
            <a href={`${DOWNLOADS}latest.json`} target="_blank" rel="noreferrer">
              File fingerprints (SHA-256)
            </a>
          </p>
        </>
      )}
    </>
  )
}

function DownloadRow({ table }: { table: DownloadTable }) {
  const [open, setOpen] = useState(false)
  const columns = useId()
  return (
    <div className="dl">
      <b>{table.name}</b>
      <span className="dl__get">
        <a href={`${DOWNLOADS}${table.file}`} download aria-label={`${table.name}, CSV, ${sizeText(table.bytes)}`}>
          CSV
        </a>{' '}
        {sizeText(table.bytes)}
      </span>
      <span>
        {table.per} · {table.rows.toLocaleString('en-US')} rows
      </span>
      <button type="button" className="here__more" aria-expanded={open} aria-controls={columns} onClick={() => setOpen(!open)}>
        {open ? 'Hide columns' : 'Columns'}
        <svg width="7" height="6" viewBox="0 0 7 6" aria-hidden="true">
          <path d={open ? 'M3.5 0 7 6H0Z' : 'M3.5 6 0 0h7Z'} />
        </svg>
      </button>
      <dl className="cols" id={columns} hidden={!open}>
        {table.columns.map(([name, meaning]) => (
          <Fragment key={name}>
            <dt>
              <code>{name}</code>
            </dt>
            <dd>{meaning}</dd>
          </Fragment>
        ))}
      </dl>
    </div>
  )
}

function Credits({ onGo }: { onGo: (page: Info) => void }) {
  return (
    <>
      <h3>Data</h3>
      <p>
        The sources, their releases and their terms are on the{' '}
        <button type="button" className="linkish" onClick={() => onGo('data')}>
          Data
        </button>{' '}
        page.
      </p>
      <h3>Map</h3>
      <p>MapLibre GL draws the map. The tiles are from OpenFreeMap, in the OpenMapTiles format, with data from OpenStreetMap.</p>
      <h3>Inspired by</h3>
      <p>
        <Out href="https://www.nytimes.com/video/business/100000011168809/can-your-college-affect-your-income.html">“Can Your College Affect Your Income?”</Out>, a New York Times video by
        Arfa Momin, Nour Idriss, Rafaela Balster and Edward Vega (October 8, 2026). Gradvane is an independent project. It is not affiliated with or endorsed by The New York Times.
      </p>
      <h3>Built with</h3>
      <p>Python and DuckDB make the data files. React, TypeScript and Vite make the page. The type is Inter and Fraunces.</p>
      <h3>Built on</h3>
      <dl className="specs">
        <dt>Writing and testing</dt>
        <dd>MacBook Pro, Apple M1 Pro, 16 GB of memory, 512 GB drive</dd>
        <dt>Data and test builds</dt>
        <dd>Dell Precision 3460, Intel Core i7-12700 (12 cores), 32 GB of memory, 1 TB NVMe drive, Ubuntu 26.04</dd>
      </dl>
    </>
  )
}

interface Props {
  page: Info
  /** What the link back names: the major whose list it returns to. */
  back: string
  onBack: () => void
  onGo: (page: Info) => void
}

export function InfoPage({ page, back, onBack, onGo }: Props) {
  return (
    <>
      <button type="button" className="back" onClick={onBack}>
        ‹ Back to {back}
      </button>
      <div className="page__name">
        <h2>{TITLES[page]}</h2>
      </div>
      <div className="words">{page === 'about' ? <About /> : page === 'data' ? <Data /> : <Credits onGo={onGo} />}</div>
      <p className="foot foot--last">
        <InfoLinks on={page} onGo={onGo} />
      </p>
    </>
  )
}
