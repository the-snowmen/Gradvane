import { Fragment, useId } from 'react'

import type { Areas, Major, States, WorkPay } from '../data/types'
import { stateCard } from '../lib/wording'
import { Icon } from './Icon'
import { Rich } from './Rich'

interface Props {
  major: Major
  work: WorkPay
  /** The same people in all states together. Null when there is no such figure. */
  us: WorkPay | null
  state: States['states'][string]
  /** The state's two letters, beside its figure. */
  code: string
  /** The metro area of the place. Null when it is in none. */
  area: Areas['areas'][string] | null
  open: boolean
  onOpen: (open: boolean) => void
}

/**
 * Pay of young graduates who work in the state a search starts from, from any school, beside
 * the figure for the same people in all states. One line, so the list keeps its room: the rest opens on a press.
 */
export function StateCard({ major, work, us, state, code, area, open, onOpen }: Props) {
  const card = stateCard(major, work, us, state, area)
  const details = useId()
  return (
    <section className="here" aria-label={card.title}>
      <div className="here__line">
        <p className="here__who">
          <b>{card.title}</b>
          {/* A long line breaks in the major's name or between the parts: "Accounting graduates", "from any school,", "ages 24 to 28". */}
          <span>
            {card.who.map((part, i) => (
              <Fragment key={part}>
                {i > 0 && ' '}
                <span className={i > 0 ? 'here__part' : undefined}>{part}</span>
              </Fragment>
            ))}
          </span>
        </p>
        <p className="here__figures">
          <span>
            <b>{card.pay}</b> <abbr title={state.name}>{code}</abbr>
          </span>
          {card.us && (
            <span>
              <b>{card.us}</b> all states
            </span>
          )}
          {card.compared && <span className="chip">{card.compared}</span>}
        </p>
        <button type="button" className="btn btn--quiet btn--small" aria-expanded={open} aria-controls={details} onClick={() => onOpen(!open)}>
          {open ? 'Hide details' : 'Details'}
          <Icon name={open ? 'up' : 'down'} size={14} />
        </button>
      </div>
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
