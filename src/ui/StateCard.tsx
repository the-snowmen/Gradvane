import { useId } from 'react'

import type { Areas, Major, States, WorkPay } from '../data/types'
import { stateCard } from '../lib/wording'
import { Rich } from './Rich'

interface Props {
  major: Major
  work: WorkPay
  /** The same people in all states together. Null when there is no such figure. */
  us: WorkPay | null
  state: States['states'][string]
  /** The metro area of the place. Null when it is in none. */
  area: Areas['areas'][string] | null
  open: boolean
  onOpen: (open: boolean) => void
}

/**
 * Pay of young graduates who work in the state a search starts from, beside the US figure
 * for the same people. Short, so the list keeps its room: the rest opens on a press.
 */
export function StateCard({ major, work, us, state, area, open, onOpen }: Props) {
  const card = stateCard(major, work, us, state, area)
  const details = useId()
  return (
    <section className="card here" aria-label={card.title}>
      <h2>{card.title}</h2>
      <p className="here__figures">
        <span className="here__state">
          {card.place} <b>{card.pay}</b>
        </span>
        {card.us && (
          <span>
            All US <b>{card.us}</b>
          </span>
        )}
      </p>
      <small>{card.who}</small>
      <button type="button" className="here__more" aria-expanded={open} aria-controls={details} onClick={() => onOpen(!open)}>
        {open ? 'Hide details' : 'Details'}
        <svg width="7" height="6" viewBox="0 0 7 6" aria-hidden="true">
          <path d={open ? 'M3.5 0 7 6H0Z' : 'M3.5 6 0 0h7Z'} />
        </svg>
      </button>
      <div id={details} className="here__details" hidden={!open}>
        <small>{card.ranges}</small>
        {card.half && (
          <small className="here__half">
            <Rich text={card.half} />
          </small>
        )}
        {card.prices && <small>{card.prices}</small>}
      </div>
    </section>
  )
}
