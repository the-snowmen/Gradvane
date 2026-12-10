import { useId, useState } from 'react'

import type { CostCard as Card } from '../lib/wording'
import { Rich } from './Rich'

/** What a year costs at a school: tuition and net price, with the net price by family income behind "Details". */
export function CostCard({ card }: { card: Card }) {
  const [open, setOpen] = useState(false)
  const details = useId()
  // What graduates owe goes with the cost figures, and stands alone at a school that has none.
  const debt = card.debt && (
    <p className="costline">
      <Rich text={card.debt} />
    </p>
  )
  return (
    <>
      {card.figures.length > 0 && (
        <section className="card here cost" aria-label="What a year costs">
          <h2>What a year costs</h2>
          <button type="button" className="here__more" aria-expanded={open} aria-controls={details} onClick={() => setOpen(!open)}>
            {open ? 'Hide details' : 'Details'}
            <svg width="7" height="6" viewBox="0 0 7 6" aria-hidden="true">
              <path d={open ? 'M3.5 0 7 6H0Z' : 'M3.5 6 0 0h7Z'} />
            </svg>
          </button>
          <p className="here__figures">
            {card.figures.map(({ name, value }, i) => (
              <span key={name} className={i === 0 ? 'here__state' : undefined}>
                {name} <b>{value}</b>
              </span>
            ))}
          </p>
          <small>{card.who}</small>
          {debt}
          <div className="here__details" id={details} hidden={!open}>
            {card.bands.length > 0 && (
              <div className="bands">
                <em>Net price by family income</em>
                {card.bands.map(({ income, price, share }) => (
                  <BandRow key={income} income={income} price={price} share={share} />
                ))}
              </div>
            )}
            {card.notes.map((note) => (
              <small key={note}>{note}</small>
            ))}
          </div>
        </section>
      )}
      {card.figures.length === 0 && debt}
    </>
  )
}

function BandRow({ income, price, share }: { income: string; price: string | null; share: number }) {
  return (
    <>
      <span>{income}</span>
      <i style={{ width: `${Math.round(share * 100)}%` }} />
      {price === null ? <b className="dim">Not shown</b> : <b>{price}</b>}
    </>
  )
}
