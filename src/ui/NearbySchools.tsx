import { useEffect, useRef, useState } from 'react'

import { PRICE_LABEL, type CostAxis, type PayYear, type PlotPoint } from '../lib/costPlot'
import { dollars, money } from '../lib/pay'
import { shortName } from '../lib/programs'
import { MEASURE_NAMES } from '../lib/spread'
import { wordsOf } from '../lib/words'
import { Icon } from './Icon'
import { useSchoolMarks } from './SchoolMarks'

interface Props {
  choices: readonly PlotPoint[]
  year: PayYear
  axis: CostAxis
  onZoom?: () => void
  onSelect: (id: string) => void
  onClose: () => void
}

export function NearbySchools({ choices, year, axis, onZoom, onSelect, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const marks = useSchoolMarks()
  const [query, setQuery] = useState('')
  const terms = wordsOf(query)
  const results = !terms.length ? choices : choices.filter(({ school }) => {
    const words = wordsOf([school.name, shortName(school.name), school.alias, school.city, school.state].join(' '))
    return terms.every((term) => words.some((word) => word.startsWith(term)))
  })
  useEffect(() => {
    const box = dialog.current!
    box.showModal()
    return () => box.close()
  }, [])
  return (
    <dialog ref={dialog} className="explore-dialog nearby-schools" aria-labelledby="choose-school" onCancel={onClose}
      onClick={(event) => event.target === dialog.current && onClose()}>
      <div>
        <header>
          <h2 id="choose-school">{choices.length} schools near this point</h2>
          <button type="button" className="btn btn--icon" aria-label="Close nearby schools" onClick={onClose}><Icon name="x" /></button>
        </header>
        <div>
          <p>{PRICE_LABEL[axis]} · Median pay {MEASURE_NAMES[year]}</p>
          {choices.length > 8 && <input className="input" type="search" placeholder="School, city, or state code"
            aria-label="Search schools near this point" value={query} onChange={(event) => setQuery(event.target.value)} />}
        </div>
        <div className="nearby-schools__list">
          {!results.length && <p role="status">No schools in this group match. Try a different name or state code.</p>}
          {results.map(({ school, cost, pay }) => {
            const status = marks.get(school.id)
            return (
              <button type="button" key={school.id} data-choice={school.id} onClick={() => onSelect(school.id)}>
                <span>
                  <b>{shortName(school.name)}</b> · {school.state}
                  <small>{dollars(cost)} · {money(pay)}{status?.saved && ' · Favorite'}{status?.compared && ' · In comparison'}</small>
                </span>
                <Icon name="right" />
              </button>
            )
          })}
        </div>
        {onZoom && <button type="button" className="btn btn--primary" onClick={onZoom}>Zoom in here</button>}
      </div>
    </dialog>
  )
}
