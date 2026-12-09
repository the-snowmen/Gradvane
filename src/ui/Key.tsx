import type { ReactNode } from 'react'

import { stepNames, type Steps } from '../lib/pay'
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

/** What the marks on the map and in the list mean. Only marks that are on the screen are named. */
export function ListKey({ steps, near }: { steps: Steps; near: readonly Near[] }) {
  return (
    <div className="key">
      {near.some((program) => program.year4 !== null) &&
        stepNames(steps).map((name, i) => (
          <KeyItem key={name} mark={<Dot step={i + 1} r={6} x={7} y={7} />}>
            {name}
          </KeyItem>
        ))}
      {near.some((program) => program.campuses > 1 && program.year4 !== null) && <KeyItem mark={<Dot step={3} r={7} shared x={7} y={7} />}>One figure for all campuses</KeyItem>}
      {near.some((program) => program.year1 !== null && program.year4 !== null) && <KeyItem mark={<circle className="first" cx="7" cy="7" r="4.5" />}>1 year out</KeyItem>}
      {near.some((program) => program.year4 === null) && <KeyItem mark={<Dot step={null} r={7} x={7} y={7} />}>Not shown</KeyItem>}
    </div>
  )
}
