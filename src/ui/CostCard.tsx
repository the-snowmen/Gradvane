import { useId, useState } from 'react'

import { INCOMES, type CostCard as Card } from '../lib/wording'
import { Icon } from './Icon'
import { IncomeSelect, type IncomeChoice } from './IncomeSelect'
import { Rich } from './Rich'
import { Stats } from './Stats'

/**
 * What a year costs at a school, and what graduates borrowed: up to four figures. Who they are
 * for, the net price by family income and the notes are behind "Details".
 */
export function CostCard({ card, income, onIncome }: { card: Card } & IncomeChoice) {
  const [open, setOpen] = useState(false)
  const details = useId()
  if (card.figures.length === 0) return null
  return (
    <section className="costs" aria-label="What a year costs">
      <div className="costs__top">
        <h3>What a year costs</h3>
        <button type="button" className="btn btn--quiet btn--small" aria-expanded={open} aria-controls={details} onClick={() => setOpen(!open)}>
          {open ? 'Hide details' : 'Details'}
          <Icon name={open ? 'up' : 'down'} size={14} />
        </button>
      </div>
      <Stats stats={card.figures.map(({ name, value }) => ({ value, label: name }))} className="stats--cost" />
      {income !== null && <p className="costs__selected" role="status">
        <span>Net price for {INCOMES[income]}</span>
        <strong>{card.bands[income]?.price ?? 'Not reported'}</strong>
      </p>}
      <div className="here__details" id={details} hidden={!open}>
        {card.who && <small>{card.who}</small>}
        {card.debt && (
          <small>
            <Rich text={card.debt} />
          </small>
        )}
        {(card.bands.length > 0 || income !== null) && <>
          <IncomeSelect income={income} onIncome={onIncome} />
          <small>Applies to net prices throughout this tab. Shared links use all incomes.</small>
        </>}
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
