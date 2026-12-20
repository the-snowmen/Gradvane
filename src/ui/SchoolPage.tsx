import { useEffect, useMemo, useState, type ReactNode } from 'react'

import { loadSchool, type Base } from '../data/load'
import type { Major, School, SchoolFile, Taught } from '../data/types'
import { along } from '../lib/axis'
import { pageCsv, pageFileName } from '../lib/csv'
import { listScale, money, shortMoney, stepOf, type Scale } from '../lib/pay'
import { atSchool, hasPay, missingNote, shortName } from '../lib/programs'
import { saveText } from '../lib/save'
import { AWAY, aboutCount, admitsText, aidLine, campusesLine, costCard, pageNotes, schoolLine } from '../lib/wording'
import { plain } from '../lib/words'
import { BackButton } from './BackButton'
import { CostCard } from './CostCard'
import { Dot } from './Dot'
import { FavoriteButton } from './Favorites'
import type { IncomeChoice } from './IncomeSelect'
import { KeyItem } from './Key'
import { MajorComparison } from './MajorComparison'
import { MissingPay } from './MissingPay'
import { PanelFoot } from './PanelFoot'
import { Rich } from './Rich'
import { Stats } from './Stats'

const PAD = 10

export interface Line extends Taught {
  of: Major
}

interface Props extends IncomeChoice {
  base: Base
  school: School
  activeMajor: string | undefined
  majorTable: string[] | null
  onMajorTable: (ids: string[] | null) => void
  saved: boolean
  onFavorite: () => void
  renderMenu?: (save: (() => void) | null) => ReactNode
  /** What the list was showing, to go back to: "Accounting near La Crosse". */
  back: string
  narrow: boolean
  onBack: () => void
  /** Opens the Data page, which the notes name. */
  onData: () => void
  /** A major was pressed: show its list. */
  onMajor: (id: string) => void
}

/** One school with all its majors: its pay, the US median, and the range across schools. */
export function SchoolPage({ base, school, activeMajor, majorTable, onMajorTable, income, onIncome, saved, onFavorite, renderMenu, back, narrow, onBack, onData, onMajor }: Props) {
  const [taught, setTaught] = useState<({ id: string } & SchoolFile) | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [typed, setTyped] = useState('')
  const [hide, setHide] = useState(true)
  const [lastComparison, setLastComparison] = useState<string[] | null>(null)

  useEffect(() => {
    let gone = false
    setFailed(false)
    loadSchool(school.id).then(
      (file) => !gone && setTaught({ id: school.id, ...file }),
      () => !gone && setFailed(true),
    )
    return () => {
      gone = true
    }
  }, [school.id, attempt])

  const majors = useMemo(() => new Map(base.majors.map((one) => [one.id, one])), [base])
  const all = useMemo(
    (): Line[] =>
      taught?.id === school.id
        ? taught.rows.flatMap((row) => (majors.has(row.major) ? [{ ...row, of: atSchool(majors.get(row.major)!, school.id) }] : []))
        : [],
    [taught, school.id, majors],
  )
  const paid = useMemo(() => all.filter(hasPay), [all])
  const compared = paid.filter((line) => line.year4 !== null && line.of.us.year4 !== null)
  const above = compared.filter((line) => line.year4! > line.of.us.year4!).length

  const words = plain(typed).trim()
  const matching = useMemo(() => words ? all.filter((line) => plain(`${line.of.name} ${line.of.also.join(' ')}`).includes(words)) : all, [all, words])
  const lines = useMemo(
    () =>
      (hide ? matching.filter(hasPay) : matching)
        .toSorted((a, b) => Number(hasPay(b)) - Number(hasPay(a)) || (b.year4 ?? -1) - (a.year4 ?? -1) || (b.year1 ?? 0) - (a.year1 ?? 0) || a.of.name.localeCompare(b.of.name)),
    [matching, hide],
  )

  const scale = useMemo((): Scale | null => {
    const pays = paid.flatMap((line) => line.year4 === null ? [] : [line.year4, ...(line.of.us.year4 === null ? [] : [line.of.us.year4]), ...(line.of.across ? [line.of.across[1], line.of.across[2]] : [])])
    return pays.length > 0 ? listScale(pays) : null
  }, [paid])

  const width = narrow ? 116 : 150
  const ready = taught?.id === school.id
  const cost = ready ? costCard(taught.cost, income !== null) : null
  const aid = ready ? aidLine(taught.aid) : null
  const campuses = ready ? campusesLine(school, taught.campuses, (code) => base.states.states[code]?.name ?? AWAY[code] ?? code) : null
  const download = ready && lines.length > 0 ? () => saveText(pageFileName(shortName(school.name)), pageCsv(school, lines)) : null
  const said = schoolLine(above, compared.length)

  return (
    <>
      {renderMenu?.(download)}
      <BackButton to={back} onBack={onBack} />
      <div className="page__name">
        <FavoriteButton saved={saved} onToggle={onFavorite} />
        <h2>{shortName(school.name)}</h2>
        <span>
          {school.city}, {school.state} · {school.public ? 'Public' : 'Private'}
          {school.admits !== null && ` · ${admitsText(school.admits)} of applicants`}
        </span>
      </div>
      <div className="panel__scroll">
      {failed && !ready ? (
        <div className="card offer" role="alert">
          <span>This school’s majors did not load. Check the connection.</span>
          <button type="button" className="btn" onClick={() => setAttempt((now) => now + 1)}>
            Try again
          </button>
        </div>
      ) : !ready ? (
        <p className="loading" role="status">
          Loading the majors.
        </p>
      ) : (
        <>
          {campuses && (
            <p className="campuses">
              <Rich text={campuses} />
            </p>
          )}
          {cost && <CostCard card={cost} income={income} onIncome={onIncome} />}
          {typeof said === 'string' ? <p className="say">{said}</p> : <Stats stats={[said]} testId="above" />}
          {/* Beside the pay it is about: how much of the school the pay can speak for. */}
          {aid && (
            <p className="aidline">
              <Rich text={aid} />
            </p>
          )}
          <div className="tools">
            <input className="input find" type="search" placeholder="Find a major" aria-label="Find a major" value={typed} onChange={(event) => setTyped(event.target.value)} />
            {all.length > 1 && <button type="button" className="btn btn--small" onClick={() => {
              const first = words && lines.length ? lines[0].major : activeMajor
              onMajorTable(lastComparison ?? (first && all.some((row) => row.major === first) ? [first] : []))
            }}>Compare majors</button>}
            <label>
              <input type="checkbox" checked={hide} onChange={(event) => setHide(event.target.checked)} />
              Hide majors without pay
            </label>
          </div>
          {majorTable && <MajorComparison school={school} lines={all} ids={majorTable} onChange={onMajorTable} onClose={() => {
            setLastComparison(majorTable.length ? majorTable : null)
            onMajorTable(null)
          }} />}
          {scale && (
            <div className="key">
              <KeyItem mark={<circle className="key-dot" cx="7" cy="7" r="5" />}>This school, 4 years out</KeyItem>
              <KeyItem width={6} mark={<line className="us-tick" x1="3" x2="3" y1="0" y2="14" />}>
                US median for the reported field
              </KeyItem>
              <KeyItem width={20} mark={<rect className="across" x="1" y="3" width="18" height="8" rx="2" />}>
                Approx. 10th–90th percentiles across schools
              </KeyItem>
            </div>
          )}
          {lines.length === 0 && matching.length > 0 ? (
            <div className="card empty-results">
              <h3>{words ? 'Matching majors have no reported pay.' : 'No major here shows pay.'}</h3>
              <button type="button" className="btn" onClick={() => setHide(false)}>
                Show {matching.length} {matching.length === 1 ? 'major' : 'majors'} without pay
              </button>
            </div>
          ) : lines.length === 0 ? (
            <p className="say">{words ? 'No major here has a name like that.' : 'No major here shows pay.'}</p>
          ) : (
            <div className={`rows rows--page${narrow ? ' rows--narrow' : ''}`}>
              <div className="row row--head">
                <span>Major</span>
                {scale ? <Ticks scale={scale} width={width} /> : <span />}
                {!narrow && <span className="num">1 year out</span>}
                <span className="num">
                  {narrow ? (
                    <>
                      <small>Median</small>
                      4 years out
                      <small>US median</small>
                    </>
                  ) : (
                    '4 years out'
                  )}
                </span>
                {!narrow && <span className="num">Graduates</span>}
                {!narrow && <span className="num">US median</span>}
              </div>
              <ul>
                {lines.map((line) => (
                  <PageRow key={line.major} id={school.id} line={line} scale={scale} width={width} narrow={narrow} onMajor={onMajor} />
                ))}
              </ul>
            </div>
          )}
        </>
      )}
      </div>
      <PanelFoot notes={pageNotes(all.length, paid.length)} onData={onData} onDownload={download} />
    </>
  )
}

function Ticks({ scale, width }: { scale: Scale; width: number }) {
  return (
    <svg width={width} height="16" aria-hidden="true">
      {scale.ticks.map((tick) => (
        <text key={tick} className="tick" x={along(tick * 1000, scale, PAD, width - PAD)} y="12">
          {shortMoney(tick * 1000)}
        </text>
      ))}
    </svg>
  )
}

function PageRow({ id, line, scale, width, narrow, onMajor }: { id: string; line: Line; scale: Scale | null; width: number; narrow: boolean; onMajor: (id: string) => void }) {
  const { of, year1, year4, counted } = line
  const us = of.us.year4
  const x = (pay: number): number => (scale ? along(pay, scale, PAD, width - PAD) : 0)
  const height = narrow ? 48 : 29
  const y = height / 2
  const spoken = [
    of.name,
    year4 !== null && `${money(year4)} 4 years out`,
    missingNote(of, { id, year1, year4 }),
    year1 !== null && `${money(year1)} 1 year out`,
    year4 !== null && counted !== null && aboutCount(counted),
    us !== null && `US median ${money(us)}`,
    of.across && `${of.inside} of ${of.with_pay} schools with four-year data between ${money(of.across[1])} and ${money(of.across[2])}`,
  ]
  return (
    <li>
      <button type="button" className="row" style={{ height }} aria-label={`${spoken.filter(Boolean).join(', ')}. Show the schools with data for it.`} onClick={() => onMajor(of.id)}>
        <span className="row__name">
          <b title={of.name}>{of.name}</b>
          {narrow && <small>1 year out · {year1 === null ? <MissingPay major={of} id={id} year="year1" /> : money(year1)}</small>}
        </span>
        {scale && year4 !== null ? (
          <svg width={width} height={height}>
            <line className="track" x1="0" x2={width} y1={y} y2={y} />
            {of.across && <rect className="across" x={x(of.across[1])} width={x(of.across[2]) - x(of.across[1])} y={y - 6} height="12" rx="2" />}
            {us !== null && <line className="us-tick" x1={x(us)} x2={x(us)} y1={y - 8} y2={y + 8} />}
            <Dot step={stepOf(year4)} r={7} x={x(year4)} y={y} />
          </svg>
        ) : (
          <span />
        )}
        {!narrow && <span className="num">{year1 === null ? <MissingPay major={of} id={id} year="year1" /> : money(year1)}</span>}
        {year4 === null ? (
          <span className="num dim">
            <MissingPay major={of} id={id} year="year4" />
            {narrow && us !== null && <small>US {shortMoney(us)}</small>}
          </span>
        ) : (
          <span className="num pay">
            {money(year4)}
            {narrow && us !== null && <small>US {shortMoney(us)}</small>}
          </span>
        )}
        {!narrow && <span className="num dim">{year4 === null || counted === null ? '–' : counted.toLocaleString('en-US')}</span>}
        {!narrow && (us === null ? <span className="num dim">–</span> : <span className="num">{money(us)}</span>)}
      </button>
    </li>
  )
}
