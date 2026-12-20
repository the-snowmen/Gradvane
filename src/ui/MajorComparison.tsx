import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import { loadPay } from '../data/load'
import type { Pay, School } from '../data/types'
import type { PayYear } from '../lib/costPlot'
import { findMajors } from '../lib/majorSearch'
import { difference, dollars, money } from '../lib/pay'
import { missingNote, missingPay, shortName } from '../lib/programs'
import { MAX_COMPARE } from '../lib/urlState'
import { aboutCount } from '../lib/wording'
import { Icon } from './Icon'
import { Picker } from './Picker'
import type { Line } from './SchoolPage'
import { useCopyLink } from './useCopyLink'

interface Props {
  school: School
  lines: readonly Line[]
  ids: readonly string[]
  onChange: (ids: string[]) => void
  onClose: () => void
}

export function MajorComparison({ school, lines, ids, onChange, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const scroll = useRef<HTMLDivElement>(null)
  const { copy, copied, fallback } = useCopyLink()
  const [typed, setTyped] = useState('')
  const [attempt, retry] = useState(0)
  const [programs, setPrograms] = useState(new Map<string, Pay | null>())
  const byId = useMemo(() => new Map(lines.map((line) => [line.major, line])), [lines])
  // Only request files for majors the school's own file actually lists.
  const selected = useMemo(() => ids.flatMap((id) => byId.get(id) ?? []), [ids, byId])
  const chosen = selected.map((line) => line.major)
  const choices = findMajors(lines.map(({ of }) => of), typed).filter(({ id }) => !chosen.includes(id))
  const failed = selected.some(({ major }) => programs.get(major) === null)

  useEffect(() => {
    const box = dialog.current!
    box.showModal()
    return () => box.close()
  }, [])

  // Earnings already came with the school. Load debt and work location independently,
  // so a failed request leaves the other columns and all earnings available.
  useEffect(() => {
    let gone = false
    for (const { major } of selected) {
      const store = (row: Pay | null) => {
        if (!gone) setPrograms((now) => new Map(now).set(major, row))
      }
      loadPay(major).then((rows) => store(rows.find((row) => row.school === school.id) ?? null), () => store(null))
    }
    return () => { gone = true }
  }, [selected, school.id, attempt])

  const row = (label: string, value: (line: Line) => ReactNode, highlight = false) => (
    <tr className={highlight ? 'earnings-row' : undefined}>
      <th scope="row">{label}</th>
      {selected.map((line) => <td key={line.major}>{value(line) ?? '—'}</td>)}
    </tr>
  )
  const payRows = (year: PayYear, period: string) => (
    <>
      {row(`Median pay, ${period}`, (line) => line[year] === null ? missingPay(line.of, school.id, year) : <strong>{money(line[year])}</strong>, true)}
      {row(`US median, ${period}`, ({ of }) => of.us[year] === null ? null : money(of.us[year]))}
      {row('Difference from US', (line) => line[year] !== null && line.of.us[year] !== null ? difference(line[year], line.of.us[year]) : null)}
    </>
  )
  const extra = (id: string, value: (program: Pay) => ReactNode) => {
    const record = programs.get(id)
    return record === undefined ? 'Loading…' : record === null ? 'Unavailable' : value(record)
  }
  return (
    <dialog ref={dialog} className="comparison major-comparison" aria-labelledby="major-comparison-title" onCancel={onClose}
      onClick={(event) => event.target === dialog.current && onClose()}>
      <div className="comparison__body">
        <header>
          <div>
            <h2 id="major-comparison-title">Compare majors</h2>
            <span>{shortName(school.name)} · {chosen.length} of {MAX_COMPARE} selected</span>
          </div>
          <button type="button" className="btn btn--icon" aria-label="Close major comparison" onClick={onClose}><Icon name="x" /></button>
        </header>
        {chosen.length < Math.min(lines.length, MAX_COMPARE) ? (
          <Picker label="Add a major" value="" placeholder="Find a major at this school" onType={setTyped} onOpen={() => {}}
            choices={choices.map(({ id, name }) => {
              const line = byId.get(id)!
              const pay = line.year4 !== null ? `${money(line.year4)} 4 years out` : line.year1 !== null ? `${money(line.year1)} 1 year out` : missingNote(line.of, { id: school.id, ...line })
              return { id, content: <><b>{name}</b><small>{pay}</small></> }
            })}
            hint={choices.length ? '' : 'No other majors at this school match that search.'}
            onPick={(id) => {
              onChange([...chosen, id])
              requestAnimationFrame(() => scroll.current?.scrollTo({ left: scroll.current.scrollWidth, top: 0 }))
            }} />
        ) : <p>{chosen.length === MAX_COMPARE ? 'Remove a major to add another.' : 'All majors at this school are included.'}</p>}
        {ids.length !== selected.length && <p role="status">Some linked majors are unavailable at this school.</p>}
        {failed && <div className="card offer" role="alert">
          <span>Some debt and work location figures could not load.</span>
          <button type="button" className="btn" onClick={() => retry((count) => count + 1)}>Try again</button>
        </div>}
        {selected.length > 2 && <p className="major-comparison__hint">Scroll sideways to compare all {chosen.length} majors.</p>}
        {!selected.length ? <p className="major-comparison__empty">Choose up to four majors to compare earnings, borrowing and where graduates work.</p> : (
          <div ref={scroll} className="comparison__scroll" role="region" aria-label="Major figures" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th scope="col">Major</th>
                  {selected.map(({ major, of }) => (
                    <th key={major} scope="col">
                      {of.name}
                      <small><button type="button" aria-label={`Remove ${of.name}`} onClick={() => onChange(chosen.filter((id) => id !== major))}>Remove</button></small>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {selected.some(({ of }) => of.byCode) && row('Federal field', ({ of }) => of.codes[0]?.[1])}
                {payRows('year4', '4 years')}
                {payRows('year1', '1 year')}
                {row('Debt for this major', ({ major }) => extra(major, ({ debt }) => debt === null ? null : dollars(debt)))}
                {row('Graduates counted, 4 years', ({ counted, year4 }) => counted !== null && year4 !== null ? aboutCount(counted) : null)}
                {row('Work in state, 4 years (2019–20)', ({ major }) => extra(major, ({ in_state }) => in_state == null ? null : `${in_state}%`))}
              </tbody>
            </table>
          </div>
        )}
        <details>
          <summary>About these figures</summary>
          <p>Pay counts graduates who received federal aid. The two years cover different graduating classes. Work in state covers earlier classes. US medians match each reported federal field and year. Counts use full dollars. Debt is median federal borrowing for the whole degree among borrowers. A dash means no figure is available.{school.campuses > 1 && ` The reporting group has ${school.campuses} campuses. Programs vary by campus.`}</p>
        </details>
        <footer>
          <button type="button" className="btn" onClick={copy} disabled={!selected.length}>
            <Icon name={copied ? 'check' : 'link'} /><span aria-live="polite">{copied ? 'Link copied' : 'Copy link'}</span>
          </button>
          <button type="button" className="btn btn--primary" onClick={onClose}>Done</button>
        </footer>
        {fallback}
      </div>
    </dialog>
  )
}
