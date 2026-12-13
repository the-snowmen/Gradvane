import { useMemo, useState } from 'react'

import type { Base } from '../data/load'
import type { Major } from '../data/types'
import { explain, type Filters } from '../lib/filters'
import { dollars, money } from '../lib/pay'
import { hasFigure, missingNote, shortName, type Near } from '../lib/programs'
import { findSchools, findStates } from '../lib/schoolSearch'
import { aboveLine } from '../lib/wording'
import { lowerFirst } from '../lib/words'
import { Marked } from './Marked'
import { Picker } from './Picker'

interface Props {
  autoFocus?: boolean
  income: number | null
  filters: Filters
  focusName: string | null
  costStatus: string | null
  mapped: readonly Near[]
  base: Base
  /** Null for the list of all majors. */
  major: Major | null
  /** Every school that teaches the major, by its id. With all majors, every school. */
  programs: ReadonlyMap<string, Near>
  /** What the field shows when it is not in use: the state or school that was chosen. */
  value: string
  onState: (code: string) => void
  onSchool: (id: string) => void
  onClear: () => void
}

/** The field over the list: find a school by its name or town, or show the schools of one state. */
export function Finder({ autoFocus, income, base, major, programs, filters, focusName, costStatus, mapped, value, onState, onSchool, onClear }: Props) {
  const [typed, setTyped] = useState('')
  const states = useMemo(() => findStates(base.states.states, typed), [base, typed])
  const schools = useMemo(() => findSchools(base.schools.values(), typed, (id) => {
    const program = programs.get(id)
    return program && (program.year4 ?? program.year1)
  }), [base, programs, typed])
  const counts = useMemo(() => {
    const byState = new Map<string, { total: number; reporting: number; matches: number }>()
    for (const program of programs.values()) {
      const { state } = program
      const count = byState.get(state) ?? { total: 0, reporting: 0, matches: 0 }
      count.total++
      if (hasFigure(program, filters.all)) count.reporting++
      byState.set(state, count)
    }
    for (const { state } of mapped) byState.get(state)!.matches++
    return byState
  }, [programs, mapped, filters.all])
  const what = major && lowerFirst(major.name)

  const choices = [
    ...states.map((state) => {
      const { total, reporting, matches } = counts.get(state.code) ?? { total: 0, reporting: 0, matches: 0 }
      const number = `${total} ${total === 1 ? 'school' : 'schools'}`
      return {
        id: `state:${state.code}`,
        content: (
          <>
            <b>
              <Marked text={state.name} typed={typed} />
            </b>
            <small>{!total ? what === null ? 'No schools listed' : 'No data for this major'
              : costStatus ? `${number} · ${costStatus}`
                : `${matches} of ${number} ${matches === 1 ? 'matches' : 'match'}`}</small>
            {total > 0 && <small className="found__more">{major?.name ?? 'All majors'} · {reporting} with {major ? 'pay' : 'comparisons'} · With current filters{filters.focus && filters.focus !== state.code && `, replacing ${focusName}`}</small>}
          </>
        ),
      }
    }),
    ...schools.map((school) => {
      const program = programs.get(school.id)
      const reasons = program && !costStatus ? explain(program, filters, focusName).reasons : []
      const pay = !program ? 'No data for this major' : program.year4 !== null ? `${money(program.year4)} 4 years out`
        : program.year1 !== null ? `${money(program.year1)} 1 year out` : missingNote(major, program)
      return {
        id: `school:${school.id}`,
        content: (
          <>
            <b>
              <Marked text={shortName(school.name)} typed={typed} />
            </b>
            {/* A school not in the major's list may still teach it, with no recent graduates counted or only online. */}
            <small>{what === null ? aboveLine(school) : pay}</small>
            <small className="found__more">
              <Marked text={school.city} typed={typed} />, {school.state}
            </small>
            {program && income !== null && !costStatus && <small className="found__more">
              {program.net == null ? 'Net price unavailable for this income' : `${dollars(program.net)} a year for this income`}
            </small>}
            {program && costStatus && <small className="found__more">{costStatus}</small>}
            {reasons.length > 0 && <small className="found__more found__why">
              {reasons[0].why}{reasons.length > 1 && ` · ${reasons.length - 1} more ${reasons.length === 2 ? 'filter' : 'filters'}`}
            </small>}
          </>
        ),
      }
    }),
  ]

  return (
    <div className="finder">
      <Picker
        label="Find a school or a state"
        autoFocus={autoFocus}
        quiet
        placeholder="Find a school or a state"
        value={value}
        choices={choices}
        hint={
          typed.trim().length < 2
            ? 'Type the name of a school, its town, or a state.'
            : choices.length === 0
              ? 'No school or state has a name like that.'
              : 'Choose a filtered school to see why it’s missing and review changes.'
        }
        onType={setTyped}
        onPick={(id) => {
          const [kind, key] = id.split(':')
          if (kind === 'state') onState(key)
          else onSchool(key)
        }}
        onOpen={(open) => { if (!open) setTyped('') }}
        onClear={onClear}
        clearName={focusName ? 'Clear state selection' : 'Clear school search'}
      />
    </div>
  )
}
