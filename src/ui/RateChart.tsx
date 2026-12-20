import { memo, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'

import type { AdmissionGroup, Major } from '../data/types'
import { arrowStep } from '../lib/arrows'
import { along } from '../lib/axis'
import { admissionPercent, chartScale, money, shortMoney, stepOf } from '../lib/pay'
import type { Near, Rated } from '../lib/programs'
import { useSize } from '../lib/useSize'
import { Dot } from './Dot'
import { KeyItem } from './Key'
import { SchoolTip } from './SchoolTip'
import { MarkKey, SchoolMark, useSchoolMarks } from './SchoolMarks'

const EDGE = { left: 38, right: 8, top: 26, bottom: 38 }
/** How close to a dot the pointer must be, in pixels. */
const REACH = 14

interface Props {
  major: Major
  colleges: readonly Rated[]
  groups: readonly AdmissionGroup[]
  /** Null in the whole US: every college is drawn as near. */
  miles: number | null
  narrow: boolean
  selected: string | null
  pointed: string | null
  filedUnder: (program: Near) => string | null
  onSelect: (id: string) => void
  onPoint: (id: string | null) => void
}

/** Every college as a dot: pay against the share of applicants it admits. */
/** Whether a college is within the distance, or there is none. */
const within = (college: Near, miles: number | null): boolean => miles === null || (college.miles !== null && college.miles <= miles)

export function RateChart({ major, colleges, groups, miles, narrow, selected, pointed, filedUnder, onSelect, onPoint }: Props) {
  const marks = useSchoolMarks()
  const boxRef = useRef<HTMLDivElement>(null)
  const { width, height } = useSize(boxRef)

  const scale = useMemo(() => chartScale(colleges.map((college) => college.year4)), [colleges])
  const spots = useMemo(
    () =>
      colleges.map((college) => ({
        college,
        x: EDGE.left + college.admits * (width - EDGE.left - EDGE.right),
        y: along(college.year4, scale, height - EDGE.bottom, EDGE.top),
      })),
    [colleges, scale, width, height],
  )
  const dot = narrow ? 2.5 : 3
  const shown = spots.find(({ college }) => college.id === (pointed ?? selected)) ?? null

  const nearest = (event: PointerEvent): string | null => {
    const box = boxRef.current!.getBoundingClientRect()
    const [x, y] = [event.clientX - box.left, event.clientY - box.top]
    let best: { id: string; off: number } | null = null
    for (const spot of spots) {
      // Nearby colleges have larger dots, drawn over the others, so they win when both are close.
      const off = Math.hypot(spot.x - x, spot.y - y) - (within(spot.college, miles) ? 4 : 0)
      if (off < REACH && (!best || off < best.off)) best = { id: spot.college.id, off }
    }
    return best?.id ?? null
  }

  const inner = width - EDGE.left - EDGE.right
  const splits = groups.slice(1).map((group) => group.from)

  // The arrow keys move from college to college, left to right: the ones nearby, or all where none is.
  const order = useMemo(() => {
    const near = spots.filter(({ college }) => within(college, miles))
    return (near.length > 0 ? near : spots).toSorted((a, b) => a.x - b.x || a.y - b.y).map(({ college }) => college.id)
  }, [spots, miles])
  const [focused, setFocused] = useState(false)
  // The hint about the arrow keys is for a chart reached with the keyboard, not one clicked.
  const [keyed, setKeyed] = useState(false)
  const onKeyDown = (event: KeyboardEvent) => {
    const next = arrowStep(event.key, order.indexOf(pointed ?? selected ?? ''), order.length)
    if (next !== null) {
      event.preventDefault()
      onPoint(order[next])
    } else if ((event.key === 'Enter' || event.key === ' ') && pointed) {
      event.preventDefault()
      onSelect(pointed)
    } else if (event.key === 'Escape') onPoint(null)
  }

  return (
    <>
      {!narrow && <RateKey miles={miles} groups={groups.length > 0} />}
      {marks.size > 0 && <div className="key mark-key-row"><MarkKey schools={colleges} /></div>}
      <p className="axis-title" aria-hidden="true">
        Median pay 4 years out
      </p>
      <div
        className="scatter"
        ref={boxRef}
        tabIndex={0}
        role="group"
        aria-roledescription="chart"
        aria-keyshortcuts="ArrowLeft ArrowRight Enter"
        onKeyDown={onKeyDown}
        onFocus={(event) => {
          setFocused(true)
          setKeyed(event.currentTarget.matches(':focus-visible'))
        }}
        onBlur={() => {
          setFocused(false)
          setKeyed(false)
          onPoint(null)
        }}
        aria-label={`${colleges.length} colleges, by pay 4 years out and by the share of applicants they admit. The arrow keys move from college to college. ${groups
          .map((group) => `${Math.round(group.from * 100)}% to ${Math.round(group.to * 100)}% admitted: typical pay ${money(group.typical)}, ${group.colleges} colleges.`)
          .join(' ')}`}
        onPointerMove={(event) => event.pointerType === 'mouse' && onPoint(nearest(event))}
        onPointerLeave={() => onPoint(null)}
        onClick={(event) => {
          const id = nearest(event as unknown as PointerEvent)
          if (id) onSelect(id)
        }}
      >
        {width > 0 && (
          <svg width={width} height={height}>
            {/* Every other group is shaded, so the groups read as columns. */}
            {groups.map(
              (group, i) =>
                i % 2 === 0 && <rect key={group.from} className="group-shade" x={EDGE.left + group.from * inner} width={(group.to - group.from) * inner} y="0" height={height - EDGE.bottom} />,
            )}
            {scale.ticks.map((tick) => {
              const y = along(tick * 1000, scale, height - EDGE.bottom, EDGE.top)
              return (
                <g key={tick}>
                  <line className="track" x1={EDGE.left} x2={width - EDGE.right} y1={y} y2={y} />
                  <text className="tick tick--end" x={EDGE.left - 6} y={y + 3.5}>
                    {tick === 0 ? '$0' : `$${tick}k`}
                  </text>
                </g>
              )
            })}
            {splits.map((at) => (
              <line key={at} className="split" x1={EDGE.left + at * inner} x2={EDGE.left + at * inner} y1="2" y2={height - EDGE.bottom} />
            ))}
            {[0, ...(splits.length > 0 ? splits : [0.25, 0.5, 0.75]), 1].map((at) => (
              <text key={at} className={at === 1 ? 'tick tick--end' : 'tick'} x={EDGE.left + at * inner + (at === 1 ? 6 : 0)} y={height - EDGE.bottom + 14}>
                {Math.round(at * 100)}%
              </text>
            ))}
            <text className="tick tick--name" x={EDGE.left + inner / 2} y={height - 6}>
              Share of applicants the college admits
            </text>
            <Far spots={spots} miles={miles} r={dot} />
            {spots
              .filter(({ college }) => within(college, miles) || college.id === shown?.college.id)
              .toSorted((a, b) => Number(a === shown) - Number(b === shown))
              .map(({ college, x, y }) =>
                within(college, miles) ? (
                  <Dot key={college.id} step={stepOf(college.year4)} r={miles === null ? dot + 0.5 : dot + 3} on={college.id === shown?.college.id} x={x} y={y} />
                ) : (
                  <g key={college.id}>
                    <circle className="dot-on" cx={x} cy={y} r={dot + 5} />
                    <circle className="far far--on" cx={x} cy={y} r={dot + 1} />
                  </g>
                ),
              )}
            {groups.map((group) => {
              const y = along(group.typical, scale, height - EDGE.bottom, EDGE.top)
              return (
                <g key={group.from} pointerEvents="none">
                  <line className="typical" x1={EDGE.left + group.from * inner + 3} x2={EDGE.left + group.to * inner - 3} y1={y} y2={y} />
                  <text className="typical-pay" x={EDGE.left + ((group.from + group.to) / 2) * inner} y="14">
                    {narrow ? shortMoney(group.typical) : money(group.typical)}
                  </text>
                </g>
              )
            })}
            {spots.map(({ college, x, y }) => {
              const status = marks.get(college.id)
              return status && <SchoolMark key={college.id} id={college.id} status={status} r={within(college, miles) && miles !== null ? dot + 3 : dot} x={x} y={y} />
            })}
          </svg>
        )}
        {/* A college nearby has its label on the map, unless the pointer is on the chart. */}
        {shown && (pointed !== null || !within(shown.college, miles)) && (
          <div
            className={`tip tip--chart${shown.x > width / 2 ? ' tip--left' : ''}`}
            style={{ [shown.x > width / 2 ? 'right' : 'left']: (shown.x > width / 2 ? width - shown.x : shown.x) + 14, top: Math.max(0, shown.y - 14) }}
          >
            <SchoolTip program={shown.college} major={major} filed={filedUnder(shown.college)} />
          </div>
        )}
        {keyed && pointed === null && (
          <p className="tip scatter__hint" aria-hidden="true">
            ← → move between colleges
          </p>
        )}
        <p className="quiet" aria-live="polite">
          {focused && shown && pointed !== null ? `${shown.college.name}, ${money(shown.college.year4)}, admits ${admissionPercent(shown.college.admits)}%` : ''}
        </p>
      </div>
      {narrow && <RateKey miles={miles} groups={groups.length > 0} />}
    </>
  )
}

/** The colleges farther away. There can be over a thousand, so they are drawn once. */
const Far = memo(function Far({ spots, miles, r }: { spots: readonly { college: Rated; x: number; y: number }[]; miles: number | null; r: number }) {
  return spots.filter(({ college }) => !within(college, miles)).map(({ college, x, y }) => <circle key={college.id} className="far" cx={x} cy={y} r={r} />)
})

function RateKey({ miles, groups }: { miles: number | null; groups: boolean }) {
  return (
    <div className="key">
      {miles !== null && (
        <>
          <KeyItem mark={<circle className="key-dot" cx="7" cy="7" r="5" />}>Within {miles} miles</KeyItem>
          <KeyItem mark={<circle className="far" cx="7" cy="7" r="3.5" />}>Other US colleges</KeyItem>
        </>
      )}
      {groups && (
        <KeyItem width={18} mark={<line className="typical" x1="2" x2="16" y1="7" y2="7" />}>
          Typical college in the group
        </KeyItem>
      )}
    </div>
  )
}
