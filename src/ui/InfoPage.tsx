import { Fragment, useEffect, useId, useState } from 'react'

import { BackButton } from './BackButton'
import { Icon } from './Icon'
import { DataSources, MapCredits, Out } from './Sources'
import { SoftwareCredits } from './SoftwareCredits'

import { DOWNLOADS, loadDownloads } from '../data/load'
import type { DownloadTable, Downloads } from '../data/types'
import { releaseDay, sizeText } from '../lib/csv'

/** The pages about the app itself. Each opens in the panel, as a school's page does. */
export type Info = 'about' | 'data' | 'credits'

export const INFO: Readonly<Record<Info, string>> = { about: 'About', data: 'Data', credits: 'Credits' }
const TITLES: Readonly<Record<Info, string>> = { about: 'About Gradvane', data: 'Data', credits: 'Credits' }

export const isInfo = (view: string): view is Info => view in INFO

function About() {
  return (
    <>
      <p>
        Gradvane shows what graduates of each college earn, by major. Pick a major and a place. The list and the map show the colleges nearby and the median pay of their graduates 1 and 4 years
        after a bachelor’s degree.
      </p>
      <p>
        Schools can report either year independently. Choose Cost vs earnings to see each school’s price or borrowing alongside pay for the selected year.
        Select a school to save it or compare it with others. Open its page to compare up to four majors at that school.
      </p>
      <p>
        Choose a family income range in the filters, cost chart or comparison to see average net prices after grants.
        Your choice applies across this tab and clears when you reload. Shared links use all incomes.
      </p>
      <h3>What the figures are</h3>
      <p>Pay by college is from the College Scorecard of the US Department of Education. It counts graduates who had federal aid, wherever they work now.</p>
      <p>
        Tuition, net price and debt are from the College Scorecard too. Tuition and net price are for one year. Debt is for the whole degree: what a graduate who took federal student loans
        borrowed at that school. It leaves out private loans, loans parents took, loans from an earlier school and interest. Graduates who did not borrow are not counted.
      </p>
      <p>Work in state shows the share working in the school’s state four years after graduation, measured in 2019 and 2020. The earnings figures cover later classes. Campuses can share a program’s figures. The graduate total counts each shared program once.</p>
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
      <p>Gradvane combines federal data on college costs, earnings after graduation and local prices. The agencies that publish the data do not endorse Gradvane.</p>
      <Download />
      <h3>Sources</h3>
      <p>US comparisons match the school’s federal field code and degree. A search can include several codes, each with its own US median. Counts use full dollars before rounding.</p>
      <p>Tuition covers 2025–26, net prices and undergraduate aid cover 2024–25, and admission rates are from fall 2024. Program debt covers 2022–23 and 2023–24 graduates. School debt covers fiscal years 2024 and 2025.</p>
      <p>Some Census categories combine several majors. Gradvane tests each state’s difference from the US with 80 paired survey replicates at 90% confidence.</p>
      <DataSources />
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
      <p>The CSV files include every college and major in Gradvane, regardless of your search filters. Choose <strong>Columns</strong> to see what each field means.</p>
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
            {releaseDay(found.release, ' release')}. Missing figures appear as blank cells. If pay four years after graduation is missing, check <code>earnings_note</code>.
            For missing median debt, check <code>debt_note</code>. See the source notes for credit and reuse terms.
            <span className="dlnote__links">
              <Out href={`${DOWNLOADS}${found.release}/SOURCES.txt`}>Source notes (TXT)</Out>
              <Out href={`${DOWNLOADS}latest.json`}>File checksums (SHA-256)</Out>
            </span>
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
        Gradvane uses data from the US Department of Education, the Census Bureau and the Bureau of Economic Analysis. See each source’s release details and terms of use.{' '}
        <button type="button" className="btn btn--small" onClick={() => onGo('data')}>
          Data page
          <Icon name="right" size={14} />
        </button>
      </p>
      <MapCredits />
      <h3>Inspired by</h3>
      <div className="source">
        <b><Out href="https://www.nytimes.com/video/business/100000011168809/can-your-college-affect-your-income.html">“Can Your College Affect Your Income?”</Out></b>
        <span>The New York Times · October 8, 2026</span>
        <p>Video by Arfa Momin, Nour Idriss, Rafaela Balster and Edward Vega.</p>
        <small>Gradvane is not affiliated with or endorsed by The&nbsp;New&nbsp;York&nbsp;Times.</small>
      </div>
      <h3>Built with</h3>
      <dl className="specs">
        <dt>Data preparation</dt>
        <dd>Python and DuckDB</dd>
        <dt>Web app</dt>
        <dd>React and TypeScript</dd>
        <dt>Interactive map</dt>
        <dd>MapLibre GL JS</dd>
        <dt>Interface font</dt>
        <dd>IBM Plex Sans</dd>
        <dt>Build tool</dt>
        <dd>Vite</dd>
      </dl>
      <SoftwareCredits />
      <p>
        <Out href="https://mikehuang.dev/projects/gradvane/#engineering">How I built Gradvane <span aria-hidden="true">↗</span></Out>
      </p>
    </>
  )
}

interface Props {
  page: Info
  /** What the button back names: the list or the school it returns to. */
  back: string
  onBack: () => void
  onGo: (page: Info) => void
}

export function InfoPage({ page, back, onBack, onGo }: Props) {
  return (
    <>
      <BackButton to={back} onBack={onBack} />
      <div className="page__name">
        <h2>{TITLES[page]}</h2>
      </div>
      <div className="panel__scroll">
        <div className="words">{page === 'about' ? <About /> : page === 'data' ? <Data /> : <Credits onGo={onGo} />}</div>
      </div>
    </>
  )
}
