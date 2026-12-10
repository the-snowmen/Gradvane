import { useMemo, useRef } from 'react'

import { money, stepOf } from '../lib/pay'
import { shortName, type Near } from '../lib/programs'
import { ADMITS_BARS, MEASURES, MEASURE_NAMES, counts, middle, payBars, rowsOf, valueOf, type Measure } from '../lib/spread'
import { useSize } from '../lib/useSize'
import { halfAdmitLine } from '../lib/wording'
import { Dot } from './Dot'

/** Room over the bars for the name of the mark, the height of the tallest bar, and where each row of dots sits under them. */
const TOP = 13
const TALL = 44
const ROWS = [7, 16, 25]
const DOT = 4.5
/** How near an edge a name starts or ends at its dot, so it stays inside the chart. */
const EDGE = 110

interface Props {
  measure: Measure
  onMeasure: (measure: Measure) => void
  /** Every US school of the major, for the scale of pay: it stays the same for 1 and 4 years out. */
  all: readonly Near[]
  /** The schools the bars count. */
  counted: readonly Near[]
  /** The schools drawn as dots: the ones in the list. Null when every school is listed, and the chart has bars only. */
  listed: readonly Near[] | null
  /** The major's US median for the measure. Null for the admission rate, which has none: the school in the middle is marked. */
  us: number | null
  /** What the bars count: "How 666 US schools spread". */
  title: string
  /** Which schools the dots are, for the key: "Near La Crosse". */
  dotsName: string
  /** The school the pointer is on, or the one that is pressed. */
  shown: string | null
  onSelect: (id: string) => void
  onPoint: (id: string | null) => void
}

/** How the schools of a major spread: a bar for each range of pay or of admission rate, and a dot for each school in the list. */
export function SpreadChart({ measure, onMeasure, all, counted, listed, us, title, dotsName, shown, onSelect, onPoint }: Props) {
  const boxRef = useRef<HTMLDivElement>(null)
  const { width } = useSize(boxRef)

  const pay = measure !== 'admits'
  const scale = useMemo(() => (pay ? payBars(all) : ADMITS_BARS), [pay, all])
  const values = useMemo(() => counted.flatMap((program) => valueOf(program, measure) ?? []), [counted, measure])
  const bars = useMemo(() => (scale ? counts(values, scale) : []), [values, scale])
  const mark = pay ? us : middle(values)
  const say = (value: number): string => (pay ? money(value) : `${Math.round(value * 100)}%`)
  const x = (value: number): number => (scale ? ((value - scale.low) / (scale.high - scale.low)) * width : 0)

  const base = TOP + TALL
  const dots = useMemo(() => {
    if (!listed || !scale || width === 0) return []
    const having = listed.flatMap((program) => {
      const value = valueOf(program, measure)
      // A dot at an end of the scale stays whole.
      return value === null ? [] : [{ program, value, x: Math.min(width - DOT - 1, Math.max(DOT + 1, ((value - scale.low) / (scale.high - scale.low)) * width)) }]
    })
    const rows = rowsOf(
      having.map((dot) => dot.x),
      ROWS.length,
      DOT * 2,
    )
    return having.map((dot, i) => ({ ...dot, y: TOP + TALL + ROWS[rows[i]] }))
  }, [listed, scale, measure, width])

  const most = Math.max(1, ...bars)
  const wide = bars.length ? width / bars.length : 0
  const under = base + (listed ? ROWS[ROWS.length - 1] + DOT + 2 : 0)
  // The school pointed at. With bars only it has no dot of its own, so it gets one on the line.
  const on = dots.find((dot) => dot.program.id === shown) ?? null
  const alone = listed ? null : (counted.find((program) => program.id === shown) ?? null)
  const aloneValue = alone ? valueOf(alone, measure) : null
  const named = on ? { x: on.x, text: `${shortName(on.program.name)} ${say(on.value)}` } : alone && aloneValue !== null ? { x: x(aloneValue), text: `${shortName(alone.name)} ${say(aloneValue)}` } : null
  const side = (at: number): 'start' | 'middle' | 'end' => (at < EDGE ? 'start' : at > width - EDGE ? 'end' : 'middle')
  const markRight = mark !== null && x(mark) > width / 2
  const axisName = pay ? `Median pay ${MEASURE_NAMES[measure]} at each school` : 'Share of applicants admitted'

  return (
    <div className="spread">
      <div className="spread__top">
        <h2>{title}</h2>
        <div className="seg seg--small" role="group" aria-label="What the chart measures">
          {MEASURES.map((choice) => (
            <button key={choice} type="button" aria-pressed={choice === measure} onClick={() => onMeasure(choice)}>
              {MEASURE_NAMES[choice]}
            </button>
          ))}
        </div>
      </div>
      <p className="spread__keys">
        <span>
          <i className="ksw ksw--bar" />
          US schools
        </span>
        {listed && (
          <span>
            <i className="ksw ksw--dot" />
            {dotsName}
          </span>
        )}
        {pay && (
          <span>
            <i className="ksw ksw--us" />
            All schools
          </span>
        )}
        <span className="spread__axis">{axisName}</span>
      </p>
      <div ref={boxRef}>
        {scale && width > 0 && (
          <svg width={width} height={under + 16} role="img" aria-label={`${title}, by ${axisName.toLowerCase()}.${listed ? ` Dots: ${listed.length} ${dotsName.toLowerCase()}.` : ''}`}>
            {bars.map((count, i) => count > 0 && <rect key={i} className="across" x={i * wide + 1} width={Math.max(1, wide - 2)} y={base - (count / most) * TALL} height={(count / most) * TALL} />)}
            <line className="spread__base" x1="0" x2={width} y1={base} y2={base} />
            {mark !== null && (
              <>
                <line className="us-mark" x1={x(mark)} x2={x(mark)} y1="2" y2={base} />
                <text className="mark-name" x={x(mark) + (markRight ? -5 : 5)} y="10" style={{ textAnchor: markRight ? 'end' : 'start' }}>
                  {pay ? `All schools ${say(mark)}` : halfAdmitLine(mark)}
                </text>
              </>
            )}
            {scale.ticks.map((tick) => (
              <text key={tick} className="tick" x={x(tick)} y={under + 12} style={{ textAnchor: tick === scale.low ? 'start' : tick === scale.high ? 'end' : 'middle' }}>
                {pay ? `$${tick / 1000}k` : `${Math.round(tick * 100)}%`}
              </text>
            ))}
            {dots.map(({ program, x: at, y }) => (
              <g key={program.id} className="spread__dot" data-dot={program.id} onClick={() => onSelect(program.id)} onPointerEnter={(event) => event.pointerType === 'mouse' && onPoint(program.id)} onPointerLeave={() => onPoint(null)}>
                <Dot step={stepOf(program.year4!)} r={DOT} x={at} y={y} on={program.id === shown} />
              </g>
            ))}
            {alone && aloneValue !== null && <Dot step={stepOf(alone.year4!)} r={DOT} x={x(aloneValue)} y={base} on />}
            {named && (
              <text className="mark-name spread__name" x={named.x} y={base - 6} style={{ textAnchor: side(named.x) }}>
                {named.text}
              </text>
            )}
          </svg>
        )}
      </div>
    </div>
  )
}
