import type { Major, States, WorkPay } from '../data/types'
import { stateCard } from '../lib/wording'
import { Rich } from './Rich'

/** Pay of young graduates who live and work in the state a search starts from. */
export function StateCard({ major, work, state }: { major: Major; work: WorkPay; state: States['states'][string] }) {
  const card = stateCard(major, work, state)
  return (
    <section className="card here" aria-label={card.title}>
      <h2>{card.title}</h2>
      <b className="here__pay">{card.pay}</b>
      <small>{card.who}</small>
      <small className="here__margin">{card.margin}</small>
      {card.half && (
        <small className="here__wide here__half">
          <Rich text={card.half} />
        </small>
      )}
      {card.prices && <small className="here__wide">{card.prices}</small>}
    </section>
  )
}
