import { memo, useEffect, useMemo, useRef, type KeyboardEvent, type MouseEvent } from 'react'

import { arrowStep } from '../lib/arrows'
import { along } from '../lib/axis'
import { AXES, PRICE_LABEL, PRICE_NOTE, closest, pairsOf, plotScale, readAxis, type CostAxis, type Pair, type PayYear, type PlotPoint } from '../lib/costPlot'
import { dollars, money, stepOf } from '../lib/pay'
import { shortName, type Near } from '../lib/programs'
import { MEASURE_NAMES } from '../lib/spread'
import { MAX_COMPARE } from '../lib/urlState'
import { useSize } from '../lib/useSize'
import { Dot } from './Dot'
import { FavoriteButton } from './Favorites'
import { Icon } from './Icon'

interface Props {
  schools: readonly Near[]
  pairs: readonly Pair[]
  axis: CostAxis
  year: PayYear
  us: number | null
  selected: string | null
  pointed: string | null
  favorites: readonly string[]
  compare: readonly string[]
  onAxis: (axis: CostAxis) => void
  onYear: (year: PayYear) => void
  onSelect: (id: string) => void
  onPoint: (id: string | null) => void
  onFavorite: (id: string) => void
  onCompare: (id: string) => void
  onPage: (id: string) => void
}

const tick = (value: number) => value === 0 ? '$0' : `$${value}k`
const amount = (n: number) => n.toLocaleString('en-US')

function Mark({ point, year, r, active = false }: { point: PlotPoint; year: PayYear; r: number; active?: boolean }) {
  const { x, y, pay } = point
  return <Dot step={year === 'year4' ? stepOf(pay) : 'year1'} x={x} y={y} r={r} on={active} />
}

/** Keep the full set of dots still while the pointer moves. The highlighted one is drawn again on top. */
const Marks = memo(function Marks({ points, year, r }: { points: PlotPoint[]; year: PayYear; r: number }) {
  return (
    <g className="cost-plot__marks">
      {points.map((point) => (
        <g key={point.school.id} data-school={point.school.id}>
          <Mark point={point} year={year} r={r} />
        </g>
      ))}
    </g>
  )
})

function NoPairs({ schools, axis, year, onAxis, onYear }: Pick<Props, 'schools' | 'axis' | 'year' | 'onAxis' | 'onYear'>) {
  const other = year === 'year4' ? 'year1' : 'year4'
  const changeYear = pairsOf(schools, axis, other).length > 0
  const alternative = AXES.find((key) => key !== axis && pairsOf(schools, key, year).length)
  return (
    <div className="card empty-results">
      <h3>No schools in these results report both figures.</h3>
      {changeYear && <button type="button" className="btn" onClick={() => onYear(other)}>See earnings {MEASURE_NAMES[other]}<Icon name="right" /></button>}
      {alternative && <button type="button" className="btn" onClick={() => onAxis(alternative)}>Use {PRICE_LABEL[alternative].toLowerCase()}<Icon name="right" /></button>}
      {!changeYear && !alternative && <p>Try a different major or a wider search.</p>}
    </div>
  )
}

export function CostPlot(props: Props) {
  const { schools, pairs, axis, year, us, selected, pointed, compare, favorites, onSelect, onPoint, onAxis, onYear, onFavorite, onCompare, onPage } = props
  const ref = useRef<HTMLDivElement>(null)
  const detail = useRef<HTMLDivElement>(null)
  const { width, height } = useSize(ref)
  const xScale = useMemo(() => plotScale(pairs.map((p) => p.cost), width < 420 ? 4 : 6), [pairs, width])
  const yScale = useMemo(() => plotScale([...pairs.map((p) => p.pay), ...(us === null ? [] : [us])], height < 210 ? 4 : 6), [pairs, us, height])
  const left = 46
  const right = width - 21
  const top = 12
  const bottom = height - 25
  const points = useMemo(() => pairs.map((pair) => ({
    ...pair, x: along(pair.cost, xScale, left, right), y: along(pair.pay, yScale, bottom, top),
  })), [pairs, xScale, yScale, right, bottom])
  const radius = pairs.length < 60 ? 5.5 : pairs.length < 250 ? 4 : width < 420 ? 2.7 : 3.5
  const active = pointed ?? selected
  const school = schools.find((item) => item.id === active)
  const highlight = points.find((point) => point.school.id === active)
  const pinned = school && school.id === selected
  useEffect(() => {
    if (selected) detail.current?.scrollIntoView({ block: 'nearest' })
  }, [selected])
  const compared = school && compare.includes(school.id)
  const full = compare.length >= MAX_COMPARE
  const usY = us === null ? null : along(us, yScale, bottom, top)
  const hit = (event: MouseEvent, current?: string | null) => {
    const box = ref.current!.getBoundingClientRect()
    return closest(points, event.clientX - box.left, event.clientY - box.top, current)
  }
  const keyDown = (event: KeyboardEvent) => {
    const next = arrowStep(event.key, points.findIndex(({ school }) => school.id === active), points.length)
    if (next !== null) {
      event.preventDefault()
      onPoint(points[next].school.id)
    } else if ((event.key === 'Enter' || event.key === ' ') && highlight) {
      event.preventDefault()
      onSelect(highlight.school.id)
    } else if (event.key === 'Escape') {
      onPoint(null)
      if (selected) onSelect(selected)
    }
  }
  const period = MEASURE_NAMES[year]
  return (
    <section className="cost-plot" aria-label="Cost versus earnings">
      <div className="cost-plot__top">
        <h2>Median earnings</h2>
        <div className="seg" role="group" aria-label="Earnings after graduation">
          {(['year4', 'year1'] as const).map((key) => (
            <button type="button" key={key} aria-pressed={year === key} onClick={() => onYear(key)}>{MEASURE_NAMES[key]}</button>
          ))}
        </div>
      </div>
      <div className="cost-plot__key">
        <span role="status">{amount(pairs.length)} of {amount(schools.length)} {schools.length === 1 ? 'school' : 'schools'} plotted</span>
        {us !== null && pairs.length > 0 && <span><i className="ksw ksw--us" />US median {money(us)}</span>}
      </div>
      <div className="cost-plot__box" ref={ref} tabIndex={pairs.length ? 0 : undefined}
        role="group" aria-roledescription="chart" aria-keyshortcuts="ArrowLeft ArrowRight Enter"
        aria-label={`Median pay ${period} against ${PRICE_LABEL[axis].toLowerCase()}. Use the arrow keys in order of cost. Enter selects a school. Escape clears it.`}
        onKeyDown={pairs.length ? keyDown : undefined} onBlur={() => onPoint(null)}
        onPointerMove={(event) => event.pointerType === 'mouse' && onPoint(hit(event))}
        onPointerLeave={() => onPoint(null)}
        onClick={(event) => {
          const id = hit(event, selected)
          if (id) {
            onPoint(null)
            onSelect(id)
          }
        }}>
        {!pairs.length ? <NoPairs {...props} /> : width > left + 21 && height > 50 && (
          <svg width={width} height={height} aria-hidden="true">
            {yScale.ticks.map((value) => {
              const y = along(value * 1000, yScale, bottom, top)
              return (
                <g key={value}>
                  <line className="track" x1={left} x2={right} y1={y} y2={y} />
                  <text className="tick" x={left - 10} y={y + 4} style={{ textAnchor: 'end' }}>{tick(value)}</text>
                </g>
              )
            })}
            {xScale.ticks.map((value) => {
              const x = along(value * 1000, xScale, left, right)
              return (
                <g key={value}>
                  <line className="track" x1={x} x2={x} y1={top} y2={bottom} />
                  <text className="tick" x={x} y={bottom + 18}>{tick(value)}</text>
                </g>
              )
            })}
            {usY !== null && <line className="us-mark" x1={left} x2={right} y1={usY} y2={usY} />}
            <Marks points={points} r={radius} year={year} />
            {highlight && (
              <g>
                <path className="cost-plot__guide" d={`M${left},${highlight.y} H${highlight.x} V${bottom}`} />
                <Mark point={highlight} year={year} r={Math.max(5, radius)} active />
              </g>
            )}
          </svg>
        )}
      </div>
      <label className="cost-plot__axis">
        Cost
        <select aria-label="Cost measure" value={axis} onChange={(event) => onAxis(readAxis(event.target.value))}>
          {AXES.map((key) => <option value={key} key={key}>{PRICE_LABEL[key]}</option>)}
        </select>
      </label>
      {(pairs.length > 0 || school) && (
        <div className="card cost-plot__detail" ref={detail}>
          <div aria-live="polite" aria-atomic="true">
            {!school ? (
              <p>Choose a dot to see a school. Use the arrow keys to move between schools and Enter to select.</p>
            ) : (
              <>
                <b>{shortName(school.name)} · {school.state}</b>
                <p>
                  {!highlight && 'Not plotted · '}
                  {school[axis] == null ? 'Cost unavailable' : `${dollars(school[axis])} ${axis.startsWith('debt') ? 'borrowed' : 'per year'}`} · {school[year] == null ? `No earnings reported ${period}` : `${money(school[year])} earned ${period}`}
                </p>
              </>
            )}
          </div>
          {pinned && <div className="cost-plot__actions">
            <FavoriteButton saved={favorites.includes(school.id)} onToggle={() => onFavorite(school.id)} />
            <button className="btn btn--small" type="button" onClick={() => onPage(school.id)}>All majors <Icon name="right" size={14} /></button>
            <button className="btn btn--small" type="button" disabled={full && !compared} onClick={() => onCompare(school.id)}>
              {compared ? 'Remove from compare' : full ? 'Compare limit reached' : 'Add to compare'}
            </button>
          </div>}
        </div>
      )}
      <p className="cost-plot__note">{PRICE_NOTE[axis]}</p>
    </section>
  )
}
