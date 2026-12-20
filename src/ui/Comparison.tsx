import { useEffect, useRef, useState, type ReactNode } from 'react'

import { loadSchool } from '../data/load'
import type { Cost, Major, Place, School } from '../data/types'
import { milesBetween } from '../lib/geo'
import { admissionPercent, difference, dollars, money, stepOf } from '../lib/pay'
import { atSchool, missingPay, shortName, type Near } from '../lib/programs'
import { INCOMES, aboutCount, milesText } from '../lib/wording'
import { Dot } from './Dot'
import { Icon } from './Icon'
import { IncomeSelect, type IncomeChoice } from './IncomeSelect'
import { useCopyLink } from './useCopyLink'

interface Props extends IncomeChoice {
  schools: readonly School[]
  programs: ReadonlyMap<string, Near>
  major: Major | null
  origin: Place | null
  closeLabel: string
  onRemove: (id: string) => void
  onClose: () => void
}

const percent = (value: number) => `${Math.round(value * 100)}%`

export function Comparison({ schools, programs, major, origin, closeLabel, income, onIncome, onRemove, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const table = useRef<HTMLDivElement>(null)
  const { copy, copied, fallback } = useCopyLink()
  const [costs, setCosts] = useState<Map<string, Cost | null>>(new Map())
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const box = dialog.current!
    box.showModal()
    return () => box.close()
  }, [])

  // The full cost breakdown lives in individual school files. One failed read
  // should not hide the prices for the other schools.
  useEffect(() => {
    let gone = false
    setFailed(false)
    Promise.allSettled(schools.map(async ({ id }) => [id, (await loadSchool(id)).cost] as const)).then((entries) => {
      if (gone) return
      setCosts(new Map(entries.flatMap((entry) => entry.status === 'fulfilled' ? [entry.value] : [])))
      setFailed(entries.some((entry) => entry.status === 'rejected'))
    })
    return () => {
      gone = true
    }
  }, [schools, attempt])

  const row = (label: ReactNode, value: (school: School, program?: Near) => ReactNode, className?: string) => (
    <tr className={className}>
      <th scope="row">{label}</th>
      {schools.map((school) => <td key={school.id}>{value(school, programs.get(school.id)) ?? '—'}</td>)}
    </tr>
  )
  const costRow = (label: ReactNode, value: (cost: Cost) => ReactNode, byIncome = false) => row(label, ({ id }) => {
    const cost = costs.get(id)
    if (cost === undefined) return failed ? 'Unavailable' : 'Loading…'
    return (cost && value(cost)) ?? (byIncome ? 'Not reported' : null)
  }, byIncome ? 'income-row' : undefined)
  const average = costRow(income === null ? 'Net price per year' : <>Annual net price<small>All incomes</small></>, (cost) => cost.net !== undefined ? dollars(cost.net) : null)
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
        {schools.length === 1 && <p>Choose a second school from Favorites or add one from the list.</p>}
        <div className="comparison__income">
          <IncomeSelect income={income} onIncome={(value) => {
            onIncome(value)
            table.current?.scrollTo({ top: 0 })
          }} />
          <p>{income === null ? 'Choose a range to compare annual net prices after grants.' : 'Annual averages after grants. Public schools count in-state students only. This range applies across the tab. Links omit your income range.'}</p>
        </div>
        {failed && (
          <div className="card offer" role="alert">
            <span>School details did not load.</span>
            <button className="btn" type="button" onClick={() => setAttempt((now) => now + 1)}>Try again</button>
          </div>
        )}
        <div ref={table} className="comparison__scroll" tabIndex={0} role="region" aria-label="School figures">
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
              {income !== null && costRow(<>Annual net price<small>{INCOMES[income]}</small></>, (cost) => {
                const price = cost.bands?.[income]
                return price == null ? null : <strong>{dollars(price)}</strong>
              }, true)}
              {income !== null && average}
              {major ? (
                <>
                  {row('Median pay, 4 years', (_, program) => program?.year4 != null ? (
                    <strong>
                      <svg width="14" height="14" aria-hidden="true"><Dot step={stepOf(program.year4)} x={7} y={7} r={6} /></svg>
                      {money(program.year4)}
                    </strong>
                  ) : program ? missingPay(major, program.id, 'year4') : 'No program data')}
                  {major.byCode && <>
                    {row('Federal field', (school, program) => program && atSchool(major, school.id).codes[0]?.[1])}
                    {row('US median, 4 years', (school, program) => {
                      const benchmark = program && atSchool(major, school.id).us.year4
                      return benchmark == null ? null : money(benchmark)
                    })}
                    {row('Difference from US', (school, program) => {
                      const benchmark = atSchool(major, school.id).us.year4
                      return program?.year4 == null || benchmark == null ? null : difference(program.year4, benchmark)
                    })}
                  </>}
                  {us != null && row(`Compared with US (${money(us)})`, (_, program) => program?.year4 != null ? difference(program.year4, us) : null)}
                  {row('Median pay, 1 year', (_, program) => program?.year1 != null ? money(program.year1) : program ? missingPay(major, program.id, 'year1') : 'No program data')}
                  {row('Graduates counted, 4 years', (_, program) => program?.year4 != null && program.counted !== null ? aboutCount(program.counted) : null)}
                  {row('Debt for this major', (_, program) => program?.debt != null ? dollars(program.debt) : null)}
                </>
              ) : (
                <>
                  {row('Majors above US median', (school) => school.compared ? `${school.above} of ${school.compared}` : null)}
                  {row('Majors offered', (school) => school.majors)}
                </>
              )}
              {income === null && average}
              {costRow('In-state tuition per year', (cost) => cost.tuition_in !== undefined ? dollars(cost.tuition_in) : null)}
              {costRow('Out-of-state tuition per year', (cost) => cost.tuition_out !== undefined ? dollars(cost.tuition_out) : null)}
              {costRow('Debt, all majors', (cost) => cost.debt !== undefined ? dollars(cost.debt) : null)}
              {row('School type', (school) => school.public ? 'Public' : 'Private')}
              {row('Applicants admitted', (school) => school.admits !== null ? admissionPercent(school.admits) + '%' : null)}
              {row('Finish in 6 years', (school) => school.finish != null ? percent(school.finish) : null)}
              {origin && row('Distance', (school) => `${milesText(milesBetween(origin, school))} mi`)}
              {schools.some((school) => school.campuses > 1) && row('Campuses in reporting group', (school) => school.campuses)}
            </tbody>
          </table>
        </div>
        <details>
          <summary>About these figures</summary>
          <p>Pay covers graduates with federal aid. Comparisons match the reported federal field. Counts use full dollars. Tuition is for 2025–26 and net price for 2024–25. The one- and four-year figures cover different classes. Net prices are annual averages after grants for first-year, full-time students with federal aid, in state at public colleges. Your aid may differ. Debt is median federal borrowing for the degree among borrowers. Completion counts first-time, full-time students. A dash means no figure is available.</p>
        </details>
        <footer>
          <button type="button" className="btn" onClick={copy}>
            <Icon name={copied ? 'check' : 'link'} />
            <span aria-live="polite">{copied ? 'Link copied' : 'Copy link'}</span>
          </button>
          <button type="button" className="btn btn--primary" onClick={onClose}>{closeLabel}</button>
        </footer>
        {fallback}
      </div>
    </dialog>
  )
}
