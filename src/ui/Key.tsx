import type { ReactNode } from 'react'

import { LABELS, METRICS, ranges, type Metric } from '../lib/explore'
import { Icon } from './Icon'
import { Menu } from './Menu'
import { RANGES } from '../lib/pay'
import type { Near } from '../lib/programs'
import { Dot } from './Dot'
import { MarkKey } from './SchoolMarks'
import { INCOMES } from '../lib/wording'

export const KeyItem = ({ mark, width = 14, children }: { mark: ReactNode; width?: number; children: ReactNode }) => (
  <span>
    <svg width={width} height="14" aria-hidden="true">
      {mark}
    </svg>
    {children}
  </span>
)

export interface MapChoice {
  metric: Metric
  onMetric: (next: Metric) => void
  all: boolean
}

export function mapLabel(metric: Metric, all: boolean) {
  return metric === 'pay' ? (all ? 'Majors to compare' : 'Median pay 4 years after graduating') : LABELS[metric]
}

function Title({ choice, title }: { choice?: MapChoice; title: string }) {
  if (!choice) return <b>{title}</b>
  return (
    <Menu buttonClass="map-choice" name="Color map by" menuName="Color map by" heading="Color map by"
      choices={METRICS.map((key) => ({ key, label: mapLabel(key, choice.all), checked: choice.metric === key, onPick: () => choice.onMetric(key) }))}>
      {title}<Icon name="down" size={14} />
    </Menu>
  )
}

export function MetricKey({ choice, near, note, over, income }: { choice: MapChoice; near: readonly Near[]; note: string | null; over: boolean; income: number | null }) {
  const { metric } = choice
  if (metric === 'pay') return null
  return (
    <div className={`paykey${over ? ' paykey--map' : ''}`}>
      <Title choice={choice} title={metric === 'net' && income !== null ? `Annual net price · Income ${INCOMES[income]}` : LABELS[metric]} />
      <div className="key">
        {ranges(metric).map((name, i) => <KeyItem key={name} mark={<Dot ramp step={4 - i} r={6} x={7} y={7} />}>{name}</KeyItem>)}
        {near.some((one) => one[metric] == null) && <KeyItem mark={<Dot step={null} x={7} y={7} />}>No figure</KeyItem>}
        <MarkKey schools={near} />
      </div>
      {note && <small className="paykey__note">{note}</small>}
    </div>
  )
}

/** The key of the list of all majors: a school with majors to set beside the US median, and one with none. */
export function CountKey({ near, title, note, choice, over = false }: { choice?: MapChoice; near: readonly Near[]; /** Which schools these are: "Schools within 100 miles of Madison". */ title: string; note?: string | null; over?: boolean }) {
  if (near.length === 0 && !choice) return null
  return (
    <div className={`paykey${over ? ' paykey--map' : ''}`}>
      <Title choice={choice} title={title} />
      <div className="key">
        <KeyItem mark={<Dot step="plain" r={5} x={7} y={7} />}>Has majors to compare</KeyItem>
        {near.some((program) => program.compared === 0) && (
          <KeyItem width={8} mark={<Dot step={null} x={4} y={7} />}>
            None to compare
          </KeyItem>
        )}
        <MarkKey schools={near} />
      </div>
      {note && <small className="paykey__note">{note}</small>}
    </div>
  )
}

/** What the colors mean, lowest pay first. It is over the map, or in the sheet on a phone. */
export function PayKey({ near, note, choice, over = false, band, onBand }: {
  choice?: MapChoice
  near: readonly Near[]
  note?: string | null
  over?: boolean
  band?: number | null
  onBand?: (band: number) => void
}) {
  if (near.length === 0 && !band && !choice) return null
  return (
    <div className={`paykey${over ? ' paykey--map' : ''}`}>
      <Title choice={choice} title={mapLabel('pay', false)} />
      <div className="key">
        {RANGES.toReversed().map(({ step, name }) => {
          const item = <KeyItem mark={<Dot step={step} r={6} x={7} y={7} />}>{name}</KeyItem>
          return onBand ? (
            <button type="button" key={step} className="paykey__range" aria-pressed={band === step} onClick={() => onBand(step)}>
              {item}
            </button>
          ) : <span key={step}>{item}</span>
        })}
        {near.some((program) => program.year4 === null) && (
          <KeyItem width={8} mark={<Dot step={null} x={4} y={7} />}>
            No 4-year pay
          </KeyItem>
        )}
        <MarkKey schools={near} />
      </div>
      {note && <small className="paykey__note">{note}</small>}
    </div>
  )
}
