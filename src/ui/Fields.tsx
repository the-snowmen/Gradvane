import { useEffect, useMemo, useState } from 'react'

import { loadTowns, loadZips, type Base, type Zip } from '../data/load'
import type { Major, Place, Town } from '../data/types'
import { findMajors } from '../lib/majorSearch'
import { findTowns, inArea } from '../lib/placeSearch'
import { ALL_MAJORS, DISTANCE, WHOLE_US } from '../lib/programs'
import { useMediaQuery } from '../lib/useMediaQuery'
import { plain } from '../lib/words'
import { Icon } from './Icon'
import { Marked } from './Marked'
import { Picker } from './Picker'

/** More than this is scrolling, not choosing. Typing narrows the list. */
const MOST = 60

/** A major in the menu, in two lines: its name, then its family and how many schools show pay. */
function MajorChoice({ major, typed }: { major: Major; typed: string }) {
  const count = major.with_pay || major.with_pay1 || 0
  const pay = count === 0 ? 'No school shows pay' : `${count === 1 ? '1 school shows' : `${count} schools show`} pay ${major.with_pay ? '4 years' : '1 year'} out`
  return (
    <>
      <b>{major.name}</b>
      <small>
        <Marked text={major.family} typed={typed} /> · {pay}
      </small>
    </>
  )
}

/** What the Major field says when no major is picked, and its first choice. */
export const ALL_NAME = 'All majors'

/** Whether what is typed asks for all majors: nothing yet, or the start of its name. */
const asksForAll = (typed: string): boolean => plain(ALL_NAME).startsWith(plain(typed).trim())

const AllChoice = () => (
  <>
    <b>{ALL_NAME}</b>
    <small>Every school, whatever it teaches</small>
  </>
)

interface Props {
  base: Base
  /** Null when no major is picked: the list of all majors. */
  major: Major | null
  /** Null for the whole US. */
  from: Place | null
  miles: number
  onMajor: (id: string) => void
  onFrom: (place: Place | null) => void
  onMiles: (miles: number) => void
  /** Starts picking a spot on the map to search near. */
  onSpot?: () => void
  /** Told which field is in use. */
  onOpen?: (field: 'major' | 'from' | null) => void
}

/** The three things a search is made of. */
export function Fields({ base, major, from, miles, onMajor, onFrom, onMiles, onSpot, onOpen }: Props) {
  const [majorText, setMajorText] = useState('')
  const majors = useMemo(() => findMajors(base.majors, majorText), [base, majorText])
  const shown = !from || miles === WHOLE_US ? 'Whole US' : `${miles} miles`
  const name = major?.name ?? ALL_NAME
  // All majors is the first choice, over the majors, when the field is empty or its name is being typed.
  const first = asksForAll(majorText) ? [{ id: ALL_MAJORS, content: <AllChoice /> }] : []

  return (
    <div className="fields">
      <Picker
        label="Bachelor’s major"
        menu
        value={name}
        choices={[...first, ...majors.slice(0, MOST).map((found) => ({ id: found.id, content: <MajorChoice major={found} typed={majorText} /> }))]}
        hint={
          majors.length === 0 && first.length === 0
            ? 'No major has a name like that. Try one word of it.'
            : majorText === name
              ? 'Type to find another major, or clear the field to see them all.'
              : `Everyday name, federal name, or family.${majors.length > MOST ? ` ${majors.length - MOST} more majors are not listed here.` : ''}`
        }
        onType={setMajorText}
        onPick={onMajor}
        onOpen={(open) => onOpen?.(open ? 'major' : null)}
      />
      <FromField base={base} from={from} onFrom={onFrom} onSpot={onSpot} onOpen={(open) => onOpen?.(open ? 'from' : null)} />
      <label className={`distance${from ? '' : ' is-off'}`} title={from ? undefined : 'Choose a place, then a distance'}>
        <span className="distance__top">
          <span className="label">Distance</span>
          <span>{shown}</span>
        </span>
        {/* The last stop is the whole US. Without a place there is no distance to choose. */}
        <input
          type="range"
          min={DISTANCE.low}
          max={WHOLE_US}
          step={DISTANCE.step}
          value={from ? miles : WHOLE_US}
          disabled={!from}
          aria-valuetext={shown}
          onChange={(event) => onMiles(Number(event.target.value))}
        />
      </label>
    </div>
  )
}

type Zips = Record<string, Zip>

/**
 * The last choice under the places: a spot on the map, with the other way to the same menu.
 * A screen without a mouse holds a finger on the map where a mouse right-clicks.
 */
function SpotChoice() {
  const touch = useMediaQuery('(hover: none)')
  return (
    <>
      <span className="found__ico">
        <Icon name="spot" />
      </span>
      <span>
        <b>Pick a spot on the map</b>
        <small>{touch ? 'Or press and hold the map.' : 'Or right-click the map.'}</small>
      </span>
    </>
  )
}

function FromField({ base, from, onFrom, onSpot, onOpen }: { base: Base; from: Place | null; onFrom: (place: Place | null) => void; onSpot?: () => void; onOpen: (open: boolean) => void }) {
  const [typed, setTyped] = useState('')
  const [used, setUsed] = useState(false)
  const [towns, setTowns] = useState<Town[] | null>(null)
  const [zips, setZips] = useState<{ digit: string; list: Zips } | null>(null)
  const [failed, setFailed] = useState(false)

  const text = typed.trim()
  const isZip = /^\d/.test(text)
  const zip = /^\d{5}/.exec(text)?.[0] ?? null
  const digit = zip?.[0] ?? null

  // The lists come when the field is first used. Most visitors to a link never need them.
  useEffect(() => {
    if (!used || towns) return
    let gone = false
    loadTowns().then(
      (list) => !gone && (setTowns(list), setFailed(false)),
      () => !gone && setFailed(true),
    )
    return () => {
      gone = true
    }
  }, [used, towns, typed])
  useEffect(() => {
    if (!digit || zips?.digit === digit) return
    let gone = false
    loadZips(digit).then(
      (list) => !gone && (setZips({ digit, list }), setFailed(false)),
      () => !gone && setFailed(true),
    )
    return () => {
      gone = true
    }
  }, [digit, zips])

  const places = useMemo((): Place[] | null => {
    if (!text) return []
    if (isZip) {
      if (!zip) return []
      if (zips?.digit !== zip[0]) return null
      const found = zips.list[zip]
      return found ? [inArea({ label: `${zip}, ${found[2]}`, lat: found[0], lon: found[1] }, found[3])] : []
    }
    return towns ? findTowns(towns, base.schools.values(), base.states.states, text) : null
  }, [base, towns, zips, text, isZip, zip])

  const hint = !text
    ? 'Type a town or a ZIP code.'
    : places === null
      ? failed
        ? 'The list of places did not load. Check the connection and type again.'
        : 'Loading the list of places.'
      : places.length > 0
        ? 'Distances are in a straight line.'
        : isZip
          ? zip
            ? 'No ZIP code area has that number. Try a town.'
            : 'A ZIP code has five digits.'
          : 'No town has a name that starts like that.'

  return (
    <Picker
      label="Live or work near"
      value={from?.label ?? ''}
      placeholder="Town or ZIP code"
      choices={places?.map((place) => ({ id: place.label, content: <b>{place.label}</b> })) ?? null}
      hint={hint}
      onType={setTyped}
      onPick={(label) => {
        const place = places?.find((found) => found.label === label)
        if (place) onFrom(place)
      }}
      onClear={() => onFrom(null)}
      clearName="Clear the place: show the whole US"
      last={onSpot && { content: <SpotChoice />, onChoose: onSpot }}
      onOpen={(open) => {
        if (open) setUsed(true)
        onOpen(open)
      }}
    />
  )
}
