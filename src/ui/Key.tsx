import type { ReactNode } from 'react'

import { RANGES } from '../lib/pay'
import type { Near } from '../lib/programs'
import { Dot } from './Dot'

export const KeyItem = ({ mark, width = 14, children }: { mark: ReactNode; width?: number; children: ReactNode }) => (
  <span>
    <svg width={width} height="14" aria-hidden="true">
      {mark}
    </svg>
    {children}
  </span>
)

/** The key of the list of all majors: a school with majors to set beside the US median, and one with none. */
export function CountKey({ near, title, note, over = false }: { near: readonly Near[]; /** Which schools these are: "Schools within 100 miles of Madison". */ title: string; note?: string | null; over?: boolean }) {
  if (near.length === 0) return null
  return (
    <div className={`paykey${over ? ' paykey--map' : ''}`}>
      <b>{title}</b>
      <div className="key">
        <KeyItem mark={<Dot step="plain" r={5} x={7} y={7} />}>Has majors to compare</KeyItem>
        {near.some((program) => program.compared === 0) && (
          <KeyItem width={8} mark={<Dot step={null} x={4} y={7} />}>
            None to compare
          </KeyItem>
        )}
      </div>
      {note && <small className="paykey__note">{note}</small>}
    </div>
  )
}

/** What the colors mean, lowest pay first. It is over the map, or in the sheet on a phone. */
export function PayKey({ near, note, over = false }: { near: readonly Near[]; /** Said under the key. */ note?: string | null; over?: boolean }) {
  if (near.length === 0) return null
  return (
    <div className={`paykey${over ? ' paykey--map' : ''}`}>
      <b>Median pay 4 years after graduating</b>
      <div className="key">
        {RANGES.map(({ step, name }) => (
          <KeyItem key={step} mark={<Dot step={step} r={6} x={7} y={7} />}>
            {name}
          </KeyItem>
        )).toReversed()}
        {near.some((program) => program.year4 === null) && (
          <KeyItem width={8} mark={<Dot step={null} x={4} y={7} />}>
            No pay figure
          </KeyItem>
        )}
      </div>
      {note && <small className="paykey__note">{note}</small>}
    </div>
  )
}
