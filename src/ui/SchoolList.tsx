import { memo, useEffect, useMemo, useRef } from 'react'

import type { WorkPay } from '../data/types'
import { along, apart } from '../lib/axis'
import { listScale, money, shortMoney, stepOf, type Scale, type Steps } from '../lib/pay'
import { shortName, type Near } from '../lib/programs'
import { milesText } from '../lib/wording'
import { Dot } from './Dot'

const PAD = 10

interface Props {
  near: readonly Near[]
  steps: Steps
  us: number | null
  /** Pay of young graduates in the state a search starts from, with the state's code. */
  work: WorkPay | null
  state: string
  /** Two lines for each school, in place of a column for each figure. */
  narrow: boolean
  selected: string | null
  pointed: string | null
  onSelect: (id: string) => void
  onPoint: (id: string | null) => void
}

/** The schools near a place with their pay, and a chart that runs down the list. */
export function SchoolList({ near, steps, us, work, state, narrow, selected, pointed, onSelect, onPoint }: Props) {
  const width = narrow ? 116 : 150
  const listRef = useRef<HTMLUListElement>(null)

  const scale = useMemo((): Scale | null => {
    const pays = near.flatMap((program) => (program.year4 === null ? [] : [program.year4, program.year1 ?? program.year4]))
    if (pays.length === 0) return null
    if (us !== null) pays.push(us)
    if (work) pays.push(work.median - work.margin, work.median + work.margin)
    return listScale(pays)
  }, [near, us, work])

  // A school pressed on the map comes into view in the list. A list that has just
  // opened stays at its top.
  const seen = useRef(selected)
  useEffect(() => {
    if (seen.current === selected) return
    seen.current = selected
    if (selected) listRef.current?.querySelector(`[data-row="${selected}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [selected])

  return (
    <div className={`rows${narrow ? ' rows--narrow' : ''}`}>
      <div className="row row--head" aria-hidden="true">
        <span>School</span>
        {!narrow && <span className="num">Miles</span>}
        {scale ? <Axis scale={scale} width={width} us={us} work={work} state={state} short={narrow} /> : <span />}
        {!narrow && <span className="num">1 year out</span>}
        <span className="num">
          4 years out
          {narrow && <small>1 year out</small>}
        </span>
        {!narrow && <span className="num">Work in state</span>}
      </div>
      <ul ref={listRef}>
        {near.map((program) => (
          <Row
            key={program.id}
            program={program}
            step={program.year4 === null ? null : stepOf(program.year4, steps)}
            scale={scale}
            width={width}
            us={us}
            work={work}
            narrow={narrow}
            on={program.id === selected}
            pointed={program.id === pointed}
            onSelect={onSelect}
            onPoint={onPoint}
          />
        ))}
      </ul>
    </div>
  )
}

function Axis({ scale, width, us, work, state, short }: { scale: Scale; width: number; us: number | null; work: WorkPay | null; state: string; short: boolean }) {
  const say = short ? shortMoney : money
  // Widths of the words at the size they are set in.
  const label = (name: string, pay: number) => ({ text: `${name} ${say(pay)}`, x: along(pay, scale, PAD, width - PAD), width: (pay >= 99_500 ? 6 : 0) + (short ? 45 : 59) })
  const labels = apart([...(work ? [label(state, work.median)] : []), ...(us === null ? [] : [label('US', us)])], -6, width + 6)
  return (
    <svg width={width} height="32">
      {scale.ticks.map((tick) => (
        <text key={tick} className="tick" x={along(tick * 1000, scale, PAD, width - PAD)} y="28">
          ${tick}k
        </text>
      ))}
      {labels.map(({ text, x }) => (
        <text key={text} className={text.startsWith('US') ? 'mark-name' : 'mark-name mark-name--state'} x={x} y="11">
          {text}
        </text>
      ))}
    </svg>
  )
}

interface RowProps {
  program: Near
  step: number | null
  scale: Scale | null
  width: number
  us: number | null
  work: WorkPay | null
  narrow: boolean
  on: boolean
  pointed: boolean
  onSelect: (id: string) => void
  onPoint: (id: string | null) => void
}

const Row = memo(function Row({ program, step, scale, width, us, work, narrow, on, pointed, onSelect, onPoint }: RowProps) {
  const { id, year1, year4, in_state: inState } = program
  const name = shortName(program.name)
  const miles = milesText(program.miles)
  const shared = program.campuses > 1
  const covers = shared && year4 !== null ? `Covers ${program.campuses} campuses, ${program.states} ${program.states === 1 ? 'state' : 'states'}` : null
  const height = (narrow ? 48 : 25) + (covers ? (narrow ? 14 : 17) : 0)
  const first = year4 === null ? null : year1

  const spoken = [
    name,
    `${miles === '<1' ? 'under 1' : miles} ${miles === '1' || miles === '<1' ? 'mile' : 'miles'}`,
    year4 === null ? 'earnings not shown' : `${money(year4)} 4 years out`,
    first !== null && `${money(first)} 1 year out`,
    inState !== null && `${inState}% work in state`,
    covers,
  ]

  return (
    <li>
      <button
        type="button"
        className={`row${on ? ' is-on' : ''}${pointed ? ' is-pointed' : ''}`}
        style={{ height }}
        data-row={id}
        aria-pressed={on}
        aria-label={spoken.filter(Boolean).join(', ')}
        onClick={() => onSelect(id)}
        onPointerEnter={(event) => event.pointerType === 'mouse' && onPoint(id)}
        onPointerLeave={() => onPoint(null)}
      >
        <span className="row__name">
          <b title={program.name}>{name}</b>
          {narrow && (
            <small>
              {miles} {miles === '1' || miles === '<1' ? 'mile' : 'miles'}
              {inState !== null && ` · ${inState}% work in state`}
            </small>
          )}
          {covers && <small>{covers}</small>}
        </span>
        {!narrow && <span className="num">{miles}</span>}
        {scale ? <Plot scale={scale} width={width} height={height} us={us} work={work} year1={first} year4={year4} step={step} shared={shared} /> : <span />}
        {!narrow && (first === null ? <span className="num dim">–</span> : <span className="num">{money(first)}</span>)}
        {year4 === null ? (
          <span className="num dim">Not shown</span>
        ) : (
          <span className="num pay">
            {money(year4)}
            {narrow && first !== null && <small>{money(first)}</small>}
          </span>
        )}
        {!narrow && (inState === null ? <span className="num dim">–</span> : <span className="num">{inState}%</span>)}
      </button>
    </li>
  )
})

function Plot({ scale, width, height, us, work, year1, year4, step, shared }: {
  scale: Scale
  width: number
  height: number
  us: number | null
  work: WorkPay | null
  year1: number | null
  year4: number | null
  step: number | null
  shared: boolean
}) {
  const x = (pay: number): number => along(pay, scale, PAD, width - PAD)
  const y = height / 2
  return (
    <svg width={width} height={height}>
      {work && (
        <>
          <rect className="band" x={x(work.median - work.margin)} width={x(work.median + work.margin) - x(work.median - work.margin)} y="0" height={height} />
          <line className="state-mark" x1={x(work.median)} x2={x(work.median)} y1="0" y2={height} />
        </>
      )}
      <line className="track" x1="0" x2={width} y1={y} y2={y} />
      {us !== null && <line className="us-mark" x1={x(us)} x2={x(us)} y1="0" y2={height} />}
      {year1 !== null && year4 !== null && (
        <>
          <line className="join" x1={x(year1)} x2={x(year4)} y1={y} y2={y} />
          <circle className="first" cx={x(year1)} cy={y} r="4.5" />
        </>
      )}
      {year4 !== null && <Dot step={step} r={7} shared={shared} x={x(year4)} y={y} />}
    </svg>
  )
}
