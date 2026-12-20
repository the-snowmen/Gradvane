import { useMemo, useRef, useState } from 'react'

import { admissionPercent, money, stepOf } from '../lib/pay'
import { shortName, type Near } from '../lib/programs'
import { ADMITS_BARS, MEASURES, MEASURE_NAMES, barName, counts, gridCount, middle, payBars, rowsOf, valueOf, type Measure } from '../lib/spread'
import { useMediaQuery } from '../lib/useMediaQuery'
import { useSize } from '../lib/useSize'
import { ALL_US, halfAdmitLine } from '../lib/wording'
import { Dot } from './Dot'
import { SchoolMark, useSchoolMarks } from './SchoolMarks'
import { Icon } from './Icon'

/** Room over the bars for the name of the mark, the height of the tallest bar, and where each row of dots sits under them. */
const TOP = 13
const TALL = 44
const ROWS = [7, 16]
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
  const marks = useSchoolMarks()
  const boxRef = useRef<HTMLDivElement>(null)
  const { width } = useSize(boxRef)

  const pay = measure !== 'admits'
  const markFor = (school: Near) => measure === 'year1' ? 'year1' : school.year4 === null ? null : stepOf(school.year4)
  const scale = useMemo(() => (pay ? payBars(all) : ADMITS_BARS), [pay, all])
  const values = useMemo(() => counted.flatMap((program) => valueOf(program, measure) ?? []), [counted, measure])
  const bars = useMemo(() => (scale ? counts(values, scale) : []), [values, scale])
  const mark = pay ? us : middle(values)
  const say = (value: number): string => (pay ? money(value) : `${admissionPercent(value)}%`)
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
  const grid = gridCount(most)
  const short = useMediaQuery('(max-height: 700px)')
  const [expanded, setOpen] = useState<boolean | null>(null)
  const open = expanded ?? !short
  // The bar the pointer is on, for its tip.
  const [bar, setBar] = useState<number | null>(null)
  const axisName = pay ? `Median pay ${MEASURE_NAMES[measure]} at each school` : 'Share of applicants admitted'

  return (
    <div className="spread">
      <div className="spread__top">
        <h2>{title}</h2>
        <span className="spread__tools">
          {open && (
            <div className="seg seg--small" role="group" aria-label="What the chart measures">
              {MEASURES.map((choice) => (
                <button key={choice} type="button" aria-pressed={choice === measure} onClick={() => onMeasure(choice)}>
                  {MEASURE_NAMES[choice]}
                </button>
              ))}
            </div>
          )}
          <button type="button" className="btn btn--icon btn--quiet btn--small" aria-label={open ? 'Hide the chart' : 'Show the chart'} title={open ? 'Hide the chart' : 'Show the chart'} aria-expanded={open} onClick={() => setOpen(!open)}>
            <Icon name={open ? 'up' : 'down'} size={14} />
          </button>
        </span>
      </div>
      {/* Hidden, not taken away, so the chart keeps its measured width. */}
      <div className="spread__body" hidden={!open}>
        <p className="spread__keys">
          <span>
            <i className="ksw ksw--bar" />
            US schools
          </span>
          {listed && (
            <span>
              <i className={measure === 'year1' ? 'ksw ksw--year1' : 'ksw ksw--dot'} />
              {dotsName}
            </span>
          )}
          {pay && us !== null && (
            <span>
              <i className="ksw ksw--us" />
              {ALL_US}
            </span>
          )}
          <span className="spread__axis">{axisName}</span>
        </p>
        <div className="spread__box" ref={boxRef}>
          {scale && width > 0 && (
            <svg width={width} height={under + 16} role="img" aria-label={`${title}, by ${axisName.toLowerCase()}.${listed ? ` Dots: ${listed.length} ${dotsName.toLowerCase()}.` : ''}`}>
              {grid !== null && (
                <>
                  <line className="spread__grid" x1="0" x2={width} y1={base - (grid / most) * TALL} y2={base - (grid / most) * TALL} />
                  <text className="tick" x="0" y={base - (grid / most) * TALL - 3} style={{ textAnchor: 'start' }}>
                    {grid} {grid === 1 ? 'school' : 'schools'}
                  </text>
                </>
              )}
              {bars.map((count, i) => count > 0 && <rect key={i} className={i === bar ? 'spread__bar spread__bar--on' : 'spread__bar'} x={i * wide + 1} width={Math.max(1, wide - 2)} y={base - (count / most) * TALL} height={(count / most) * TALL} />)}
              {/* Each bar can be pointed at over its whole height, however short it is. */}
              {bars.map(
                (count, i) =>
                  count > 0 && (
                    <rect
                      key={i}
                      className="spread__hit"
                      x={i * wide}
                      width={wide}
                      y={TOP}
                      height={TALL}
                      onPointerEnter={(event) => event.pointerType === 'mouse' && setBar(i)}
                      onPointerLeave={() => setBar(null)}
                    />
                  ),
              )}
              <line className="spread__base" x1="0" x2={width} y1={base} y2={base} />
              {mark !== null && (
                <>
                  <line className="us-mark" x1={x(mark)} x2={x(mark)} y1="2" y2={base} />
                  <text className="mark-name" x={x(mark) + (markRight ? -5 : 5)} y="10" style={{ textAnchor: markRight ? 'end' : 'start' }}>
                    {pay ? `${ALL_US} ${say(mark)}` : halfAdmitLine(mark)}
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
                  <Dot step={markFor(program)} r={DOT} x={at} y={y} on={program.id === shown} />
                </g>
              ))}
              {dots.map(({ program, x, y }) => {
                const status = marks.get(program.id)
                return status && <SchoolMark key={program.id} id={program.id} status={status} r={DOT} x={x} y={y} />
              })}
              {alone && aloneValue !== null && <Dot step={markFor(alone)} r={DOT} x={x(aloneValue)} y={base} on />}
              {named && (
                <text className="mark-name spread__name" x={named.x} y={base - 6} style={{ textAnchor: side(named.x) }}>
                  {named.text}
                </text>
              )}
            </svg>
          )}
          {bar !== null && scale && bars[bar] > 0 && (
            <div className="tip spread__tip" style={{ left: Math.min(width - 90, Math.max(90, (bar + 0.5) * wide)), top: Math.max(0, base - (bars[bar] / most) * TALL - 28) }}>
              {barName(bar, scale, pay, bars[bar])}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
