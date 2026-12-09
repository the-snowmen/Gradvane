import { useMemo, useState } from 'react'

import type { Base } from '../data/load'
import type { Major } from '../data/types'
import { money } from '../lib/pay'
import { shortName, type Near } from '../lib/programs'
import { findSchools, findStates } from '../lib/schoolSearch'
import { Marked } from './Marked'
import { Picker } from './Picker'

/** "accounting" from "Accounting", but "American Indian/Native American languages" stays. */
export const lowerFirst = (name: string): string => (/^[A-Z][a-z]/.test(name) ? name[0].toLowerCase() + name.slice(1) : name)

interface Props {
  base: Base
  major: Major
  /** Every school that teaches the major, by its id. */
  programs: ReadonlyMap<string, Near>
  /** What the field shows when it is not in use: the state or school that was chosen. */
  value: string
  onState: (code: string) => void
  onSchool: (id: string) => void
  onClear: () => void
}

/** The field over the list: find a school by its name or town, or show the schools of one state. */
export function Finder({ base, major, programs, value, onState, onSchool, onClear }: Props) {
  const [typed, setTyped] = useState('')
  const states = useMemo(() => findStates(base.states.states, typed), [base, typed])
  const schools = useMemo(() => findSchools(base.schools.values(), typed, (id) => (programs.has(id) ? programs.get(id)!.year4 : undefined)), [base, programs, typed])
  const what = lowerFirst(major.name)

  const choices = [
    ...states.map((state) => {
      const count = [...programs.values()].filter((program) => program.state === state.code).length
      return {
        id: `state:${state.code}`,
        content: (
          <>
            <b>
              <Marked text={state.name} typed={typed} />
            </b>
            <small>{count === 0 ? 'No data for this major' : `${count} ${count === 1 ? 'school has' : 'schools have'} data for ${what}`}</small>
          </>
        ),
      }
    }),
    ...schools.map((school) => {
      const program = programs.get(school.id)
      return {
        id: `school:${school.id}`,
        content: (
          <>
            <b>
              <Marked text={shortName(school.name)} typed={typed} />
            </b>
            {/* A school not in the major's list may still teach it, with no recent graduates counted or only online. */}
            <small>{!program ? 'No data for this major' : program.year4 === null ? `No pay figure for ${what}` : `${money(program.year4)} for ${what}`}</small>
            <small className="found__more">
              <Marked text={school.city} typed={typed} />, {school.state}
            </small>
          </>
        ),
      }
    }),
  ]

  return (
    <div className="finder">
      <Picker
        label="Find a school or a state"
        quiet
        placeholder="Find a school or a state"
        value={value}
        choices={choices}
        hint={
          typed.trim().length < 2
            ? 'Type the name of a school, its town, or a state.'
            : choices.length === 0
              ? 'No school or state has a name like that.'
              : 'A school that is not in the list opens on a page of its own.'
        }
        onType={setTyped}
        onPick={(id) => {
          const [kind, key] = id.split(':')
          if (kind === 'state') onState(key)
          else onSchool(key)
        }}
        onOpen={() => {}}
        onClear={onClear}
        clearName="Clear: show every school"
      />
    </div>
  )
}
