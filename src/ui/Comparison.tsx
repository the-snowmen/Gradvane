import { useEffect, useRef, useState, type ReactNode } from 'react'

import { loadSchool } from '../data/load'
import type { Cost, Major, Place, School } from '../data/types'
import { milesBetween } from '../lib/geo'
import { dollars, hundreds, money, stepOf, thousands } from '../lib/pay'
import { shortName, type Near } from '../lib/programs'
import { aboutCount, milesText } from '../lib/wording'
import { Dot } from './Dot'
import { Icon } from './Icon'
import { useCopyLink } from './useCopyLink'

interface Props {
  schools: readonly School[]
  programs: ReadonlyMap<string, Near>
  major: Major | null
  origin: Place | null
  onRemove: (id: string) => void
  onClose: () => void
}

const percent = (value: number) => `${Math.round(value * 100)}%`

/** Compare the displayed medians at the same precision as the list. */
function difference(pay: number, us: number) {
  const delta = thousands(pay) - thousands(us)
  return delta === 0 ? 'Same' : `${delta > 0 ? '+' : '−'}${dollars(Math.abs(delta) * 1000)}`
}

export function Comparison({ schools, programs, major, origin, onRemove, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { copy, copied, fallback } = useCopyLink()
  const [costs, setCosts] = useState<Map<string, Cost | null>>(new Map())
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const box = dialog.current!
    box.showModal()
    return () => box.close()
  }, [])

  // Only the individual school files have graduation rates.
  useEffect(() => {
    let gone = false
    setFailed(false)
    Promise.all(schools.map(async ({ id }) => [id, (await loadSchool(id)).cost] as const)).then(
      (entries) => !gone && setCosts(new Map(entries)),
      () => !gone && setFailed(true),
    )
    return () => {
      gone = true
    }
  }, [schools, attempt])

  const row = (label: string, value: (school: School, program?: Near) => ReactNode) => (
    <tr>
      <th scope="row">{label}</th>
      {schools.map((school) => <td key={school.id}>{value(school, programs.get(school.id)) ?? '—'}</td>)}
    </tr>
  )
  const costRow = (label: string, value: (cost: Cost) => ReactNode) => row(label, ({ id }) => {
    const cost = costs.get(id)
    if (cost === undefined) return failed ? 'Unavailable' : 'Loading…'
    return cost && value(cost)
  })
  const us = major?.us.year4
  return (
    <dialog ref={dialog} className="comparison" aria-labelledby="compare-title" onCancel={onClose}
      onClick={(event) => event.target === dialog.current && onClose()}>
      <div className="comparison__body">
        <header>
          <div>
            <h2 id="compare-title">Compare schools</h2>
            <span>{major?.name ?? 'All majors'}{origin && ` · From ${origin.label}`}</span>
          </div>
          <button type="button" className="btn btn--icon" onClick={onClose} aria-label="Close comparison"><Icon name="x" /></button>
        </header>
        {schools.length === 1 && <p>Choose another school in the list and press “Add to compare”.</p>}
        {failed && (
          <div className="card offer" role="alert">
            <span>School details did not load.</span>
            <button className="btn" type="button" onClick={() => setAttempt((now) => now + 1)}>Try again</button>
          </div>
        )}
        <div className="comparison__scroll" tabIndex={0} role="region" aria-label="School figures">
          <table>
            <thead>
              <tr>
                <th scope="col">School</th>
                {schools.map((school) => (
                  <th key={school.id} scope="col">
                    {shortName(school.name)}
                    <small>{school.city}, {school.state}</small>
                    <button type="button" aria-label={`Remove ${shortName(school.name)}`} onClick={() => onRemove(school.id)}>Remove</button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {major ? (
                <>
                  {row('Median pay, 4 years', (_, program) => program?.year4 != null ? (
                    <strong>
                      <svg width="14" height="14" aria-hidden="true"><Dot step={stepOf(program.year4)} x={7} y={7} r={6} /></svg>
                      {money(program.year4)}
                    </strong>
                  ) : null)}
                  {us != null && row(`Compared with US (${money(us)})`, (_, program) => program?.year4 != null ? difference(program.year4, us) : null)}
                  {row('Median pay, 1 year', (_, program) => program?.year4 != null && program.year1 !== null ? money(program.year1) : null)}
                  {row('Graduates counted', (_, program) => program?.year4 != null && program.counted !== null ? aboutCount(program.counted) : null)}
                  {row('Debt for this major', (_, program) => program?.debt != null ? hundreds(program.debt) : null)}
                </>
              ) : (
                <>
                  {row('Majors above US median', (school) => school.compared ? `${school.above} of ${school.compared}` : null)}
                  {row('Majors offered', (school) => school.majors)}
                </>
              )}
              {costRow('Net price per year', (cost) => cost.net !== undefined ? hundreds(cost.net) : null)}
              {costRow('In-state tuition per year', (cost) => cost.tuition_in !== undefined ? dollars(cost.tuition_in) : null)}
              {costRow('Out-of-state tuition per year', (cost) => cost.tuition_out !== undefined ? dollars(cost.tuition_out) : null)}
              {costRow('Debt, all majors', (cost) => cost.debt !== undefined ? hundreds(cost.debt) : null)}
              {row('Applicants admitted', (school) => school.admits !== null ? percent(school.admits) : null)}
              {costRow('Finish in 6 years', (cost) => cost.finish !== undefined ? percent(cost.finish) : null)}
              {origin && row('Distance', (school) => `${milesText(milesBetween(origin, school))} mi`)}
              {schools.some((school) => school.campuses > 1) && row('Campuses sharing figures', (school) => school.campuses)}
            </tbody>
          </table>
        </div>
        <details>
          <summary>About these figures</summary>
          <p>Pay counts graduates with federal aid. Net price is after grants for students with federal aid, in state at public colleges. Debt is median federal borrowing for the degree among borrowers. Completion counts first-time, full-time students. A dash means no figure is available.</p>
        </details>
        <footer>
          <button type="button" className="btn" onClick={copy}>
            <Icon name={copied ? 'check' : 'link'} />
            <span aria-live="polite">{copied ? 'Link copied' : 'Copy link'}</span>
          </button>
          <button type="button" className="btn btn--primary" onClick={onClose}>Back to list</button>
        </footer>
        {fallback}
      </div>
    </dialog>
  )
}
