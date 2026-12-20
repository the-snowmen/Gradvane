import { memo, useEffect, useLayoutEffect, useMemo, useRef } from 'react'

import type { Major } from '../data/types'
import { along, apart, countTicks } from '../lib/axis'
import { COLUMNS, LAST, LAST_CHOICES, LAST_FOR_ALL, LAST_UNITS, orderKey, orderName, pressed, type Column, type Last, type Order } from '../lib/order'
import { admissionPercent, dollars, listScale, money, shortMoney, stepOf, type Scale } from '../lib/pay'
import { hasFigure, missingNote, reportedPay, shortName, type Near } from '../lib/programs'
import { MAX_COMPARE } from '../lib/urlState'
import { ALL_US, aboutCount, aboveLine, campusLine, milesText } from '../lib/wording'
import { Dot } from './Dot'
import { FavoriteButton } from './Favorites'
import { Icon } from './Icon'
import { Menu } from './Menu'
import { MissingPay } from './MissingPay'

const PAD = 10

interface Props {
  near: readonly Near[]
  major: Major | null
  incomePrice: boolean
  favorites: readonly string[]
  compare: readonly string[]
  onFavorite: (id: string) => void
  onCompare: (id: string) => void
  /** No major is picked: how many of each school's majors are above the US median, in place of pay. */
  all?: boolean
  order: Order
  onOrder: (order: Order) => void
  /** What the last column shows, and a new choice for it. */
  last: Last
  onLast: (last: Last) => void
  /** The major's median over all US graduates, the dashed line down the rows. */
  us: number | null
  /** Every school in the US: a column of states in place of miles. */
  whole: boolean
  /** Two lines for each school, in place of a column for each figure. */
  narrow: boolean
  selected: string | null
  pointed: string | null
  onSelect: (id: string) => void
  onPoint: (id: string | null) => void
  /** Open the page of a school. */
  onPage: (id: string) => void
}

/** The schools near a place with their pay, and a chart that runs down the list. */
export function SchoolList({ near, major, incomePrice, favorites, onFavorite, compare, onCompare, all = false, order, onOrder, last, onLast, us, whole, narrow, selected, pointed, onSelect, onPoint, onPage }: Props) {
  const width = narrow ? 116 : 150
  const boxRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  const scale = useMemo((): Scale | null => {
    const pays = near.flatMap(reportedPay)
    if (pays.length === 0) return null
    if (us !== null) pays.push(us)
    return listScale(pays)
  }, [near, us])

  // The bars of the list of all majors are as long as the count of majors with earnings: the longest fills the column.
  const most = useMemo(() => (all ? Math.max(0, ...near.map((program) => program.compared)) : 0), [near, all])

  // A finder pick can both restore an empty list and select a row on the same render.
  // Wait for the row, even if it was not mounted when the selection changed.
  const seen = useRef<Element | null>(null)
  useEffect(() => {
    const row = selected ? listRef.current?.querySelector(`[data-row="${selected}"]`) ?? null : null
    if (seen.current === row) return
    seen.current = row
    const box = boxRef.current
    if (!row || !box) return
    // A row out of sight comes to the middle, where the rows around it show too.
    const [at, view] = [row.parentElement!.getBoundingClientRect(), box.getBoundingClientRect()]
    if (at.top < view.top + 48 || at.bottom > Math.min(innerHeight, view.bottom)) row.parentElement!.scrollIntoView({ block: 'center' })
  }, [selected, near])

  // A new order starts at its first school.
  const sorted = orderKey(order)
  const previousOrder = useRef(sorted)
  useLayoutEffect(() => {
    if (previousOrder.current !== sorted && boxRef.current) boxRef.current.scrollTop = 0
    previousOrder.current = sorted
  }, [sorted])

  const head = (by: Column, mark?: number, over?: string, unit?: string | null) => <Head by={by} mark={mark} over={over} unit={unit ?? undefined} order={order} onOrder={onOrder} />

  return (
    <div className={`rows${narrow ? ' rows--narrow' : ''}${all ? ' rows--count' : ''}`} ref={boxRef}>
      <div className="row row--head" role="group" aria-label="Order of the list">
        {narrow ? <span>School</span> : head('name')}
        {!narrow && head(whole ? 'state' : 'miles')}
        {all ? most > 0 ? <CountAxis most={most} width={width} /> : <span /> : scale ? <Axis scale={scale} width={width} us={us} short={narrow} /> : <span />}
        {!all && !narrow && head('year1', 3, 'Median')}
        {all ? (
          narrow ? (
            <span className="num">Above US median</span>
          ) : (
            <>
              {head('above')}
              {head('majors')}
            </>
          )
        ) : narrow ? (
          <span className="num">
            <small>Median</small>
            4 years out
            <small>1 year out</small>
          </span>
        ) : (
          head('year4', 6, 'Median')
        )}
        {!narrow && (
          <span className="head-last">
            {head(last, undefined, undefined, LAST_UNITS[last])}
            <LastMenu last={last} choices={all ? LAST_FOR_ALL : LAST} onLast={onLast} />
          </span>
        )}
      </div>
      <ul ref={listRef}>
        {near.map((program) => (
          <Row
            key={program.id}
            program={program}
            major={major}
            incomePrice={incomePrice}
            all={all}
            most={most}
            step={program.year4 === null ? null : stepOf(program.year4)}
            last={last}
            scale={scale}
            width={width}
            us={us}
            narrow={narrow}
            on={program.id === selected}
            pointed={program.id === pointed}
            onSelect={onSelect}
            onPoint={onPoint}
            onPage={onPage}
            saved={favorites.includes(program.id)}
            onFavorite={onFavorite}
            pinned={compare.includes(program.id)}
            full={compare.length >= MAX_COMPARE}
            onCompare={onCompare}
          />
        ))}
      </ul>
    </div>
  )
}

/** A column's name. Pressing it sorts by the column, and pressing it again turns the order around. */
function Head({ by, mark, over, unit, order, onOrder }: {
  by: Column
  /** Size of the column's mark in the chart. */
  mark?: number
  /** A word over the name: "Median". */
  over?: string
  /** What the figure is for, over the name too: "A year", "Whole degree". Read out after the name. */
  unit?: string
  order: Order
  onOrder: (order: Order) => void
}) {
  const on = order.by === by
  const { name } = COLUMNS[by]
  const last = name.lastIndexOf(' ') + 1
  const said = unit ? `${name}, ${unit.toLowerCase()}` : name
  return (
    <button
      type="button"
      className={`head${by === 'name' ? '' : ' num'}${on ? ' is-by' : ''}`}
      aria-pressed={on}
      aria-label={`${over ? `${over} ` : ''}${on ? `${said}, sorted: ${orderName(order)}` : said}`}
      title={`${on ? 'Turn the order around' : 'Sort by this column'}: ${orderName(pressed(order, by))}`}
      onClick={() => onOrder(pressed(order, by))}
    >
      {(mark || over || unit) && (
        <span className="head__top">
          {mark && (
            <svg className="head__mark" width="14" height="13" aria-hidden="true">
              {/* The same marks as in the rows: an open dot for 1 year out, a filled one for 4. */}
              <circle className={by === 'year1' ? 'year1' : 'year4-key'} cx={14 - mark} cy="6.5" r={mark} />
            </svg>
          )}
          {over ?? unit}
        </span>
      )}
      <span>
        {name.slice(0, last)}
        {/* The arrow stays on the line of the last word. */}
        <span className="head__end">
          {name.slice(last)}
          {on && (
            <svg className="head__arrow" width="7" height="6" viewBox="0 0 7 6" aria-hidden="true">
              <path d={order.up ? 'M3.5 0 7 6H0Z' : 'M3.5 6 0 0h7Z'} />
            </svg>
          )}
        </span>
      </span>
    </button>
  )
}

/** A school's figure in the last column as the list writes it. Null when the source has none. */
function lastText(program: Near, last: Last): string | null {
  const value = program[last] ?? null
  if (value === null) return null
  return last === 'in_state' ? `${value}%` : dollars(value)
}

/** The figure of the last column in words, for a screen reader and for the second line on a phone. */
const SPOKEN: Readonly<Record<Last, (figure: string) => string>> = {
  in_state: (figure) => `${figure} worked in state in 2019 and 2020`,
  net: (figure) => `net price ${figure}`,
  debt: (figure) => `debt for this major ${figure}`,
  debt_all: (figure) => `debt for all majors ${figure}`,
  tuition_in: (figure) => `in-state tuition ${figure}`,
  tuition_out: (figure) => `out-of-state tuition ${figure}`,
}

/** The height of a choice in the menu and of what is around them, in pixels: where the menu opens depends on how tall it is. */
/** The button beside the last column's name. It opens the choices of what the column shows. */
function LastMenu({ last, choices, onLast }: { last: Last; /** The figures the list can show: fewer when no major is picked. */ choices: readonly Last[]; onLast: (last: Last) => void }) {
  return (
    <Menu
      className="colpick"
      buttonClass="colpick__open"
      name="Change what this column shows"
      menuName="What the last column shows"
      choices={choices.map((choice) => ({ key: choice, label: LAST_CHOICES[choice], checked: choice === last, onPick: () => onLast(choice) }))}
    >
      <svg width="9" height="6" viewBox="0 0 9 6" aria-hidden="true">
        <path d="M1 1l3.5 3.5L8 1" />
      </svg>
    </Menu>
  )
}

/** How wide "All US graduates " is, at the size the name of the mark is set in. */
const ALL_US_WIDTH = 78

/**
 * The scale over the rows, with the name of the dashed line: the major's median over all US
 * graduates. Pay in the state has no line here: it counts other people, by where they work.
 */
function Axis({ scale, width, us, short }: { scale: Scale; width: number; us: number | null; short: boolean }) {
  const say = short ? shortMoney : money
  // The name sits over its mark, kept inside the column. Its width is that of the words at the size they are set in.
  const name = us === null ? null : apart([{ text: `${ALL_US} ${say(us)}`, x: along(us, scale, PAD, width - PAD), width: (us >= 99_500 ? 6 : 0) + (short ? 45 : 59) + ALL_US_WIDTH }], -30, width + 6)[0]
  return (
    <svg width={width} height="32" aria-hidden="true">
      {scale.ticks.map((tick) => (
        <text key={tick} className="tick" x={along(tick * 1000, scale, PAD, width - PAD)} y="28">
          ${tick}k
        </text>
      ))}
      {name && (
        <text className="mark-name" x={name.x} y="11">
          {name.text}
        </text>
      )}
    </svg>
  )
}

/** The scale of the bars in the list of all majors: a count of majors, from none to the most any school listed has. */
function CountAxis({ most, width }: { most: number; width: number }) {
  return (
    <svg width={width} height="32" aria-hidden="true">
      <text className="axis-name" x="0" y="11">
        Majors with earnings
      </text>
      {countTicks(most).map((tick) => (
        <text key={tick} className="tick" x={(tick / most) * (width - PAD)} y="28">
          {tick}
        </text>
      ))}
    </svg>
  )
}

/** A school's bar: as long as its count of majors with earnings, and the dark part is those above the US median. */
function Bar({ program, most, width, height }: { program: Near; most: number; width: number; height: number }) {
  const long = (count: number): number => (count / most) * (width - PAD)
  const y = height / 2 - 4
  return (
    <svg width={width} height={height}>
      {program.compared > 0 && <rect className="count-all" x="0" y={y} width={long(program.compared)} height="8" rx="2" />}
      {program.above > 0 && <rect className="count-above" x="0" y={y} width={long(program.above)} height="8" rx="2" />}
    </svg>
  )
}

interface RowProps {
  major: Major | null
  incomePrice: boolean
  saved: boolean
  pinned: boolean
  full: boolean
  onFavorite: (id: string) => void
  onCompare: (id: string) => void
  program: Near
  all: boolean
  /** The most majors with earnings any school listed has, for the bars of all majors. */
  most: number
  step: number | null
  last: Last
  scale: Scale | null
  width: number
  us: number | null
  narrow: boolean
  on: boolean
  pointed: boolean
  onSelect: (id: string) => void
  onPoint: (id: string | null) => void
  onPage: (id: string) => void
}

const Row = memo(function Row({ program, major, incomePrice, saved, onFavorite, pinned, full, onCompare, all, most, step, last, scale, width, us, narrow, on, pointed, onSelect, onPoint, onPage }: RowProps) {
  const { id, year1, year4 } = program
  const figure = lastText(program, last)
  const name = shortName(program.name)
  const miles = program.miles === null ? null : milesText(program.miles)
  const where = miles === null ? program.state : `${miles} ${miles === '1' || miles === '<1' ? 'mile' : 'miles'}`
  const covers = campusLine(program, all)
  const missing = all ? '' : missingNote(major, program)
  const price = incomePrice && program.net !== undefined ? (program.net === null ? 'Net price unavailable' : `Net price ${dollars(program.net)}/yr`) : null
  const height = (narrow ? 48 : 32) + (Number(!!covers) + Number(!!price)) * (narrow ? 14 : 17)

  const spoken = [
    name,
    miles === null ? program.state : `${miles === '<1' ? 'under 1' : miles} ${miles === '1' || miles === '<1' ? 'mile' : 'miles'}`,
    ...(all
      ? [aboveLine(program), `${program.majors} ${program.majors === 1 ? 'major' : 'majors'}`]
      : [year4 !== null && `${money(year4)} 4 years out`, year1 !== null && `${money(year1)} 1 year out`, missing]),
    figure && SPOKEN[last](figure),
    price,
    !all && year4 !== null && program.counted !== null && aboutCount(program.counted),
    covers,
  ]

  return (
    <li className={on ? 'has-more' : undefined}>
      <button
        type="button"
        className={`row${on ? ' is-on' : ''}${pointed ? ' is-pointed' : ''}`}
        style={narrow || price ? { minHeight: height } : { height }}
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
              {where}
              {figure && ` · ${SPOKEN[last](figure)}`}
            </small>
          )}
          {price && <small>{price}</small>}
          {covers && <small>{covers}</small>}
        </span>
        {!narrow && <span className="num">{miles ?? program.state}</span>}
        {all ? most > 0 ? <Bar program={program} most={most} width={width} height={height} /> : <span /> : scale ? <Plot scale={scale} width={width} height={height} us={us} year1={year1} year4={year4} step={step} /> : <span />}
        {!all && !narrow && <span className="num">{year1 === null ? <MissingPay major={major} id={id} year="year1" /> : money(year1)}</span>}
        {all ? (
          <>
            {hasFigure(program, true) ? (
              <span className="num pay">
                {program.above} of {program.compared}
              </span>
            ) : (
              <span className="num dim">–</span>
            )}
            {!narrow && <span className="num">{program.majors}</span>}
          </>
        ) : year4 === null ? (
          <span className="num dim">
            <MissingPay major={major} id={id} year="year4" />
            {narrow && <small>{year1 === null ? <MissingPay major={major} id={id} year="year1" /> : money(year1)}</small>}
          </span>
        ) : (
          <span className="num pay">
            {money(year4)}
            {narrow && <small>{year1 === null ? <MissingPay major={major} id={id} year="year1" /> : money(year1)}</small>}
          </span>
        )}
        {!narrow && (figure === null ? <span className="num dim">–</span> : <span className="num">{figure}</span>)}
      </button>
      {on && (
        <div className="row__actions">
          <p>{program.public ? 'Public' : 'Private'} · {program.admits == null ? 'Admission rate unavailable' : `${admissionPercent(program.admits)}% admitted`} · {program.finish == null ? 'Graduation rate unavailable' : `${Math.round(program.finish * 100)}% graduate in 6 years`}</p>
          {missing && <p>{missing}</p>}
          <FavoriteButton saved={saved} onToggle={() => onFavorite(id)} />
          <button type="button" className="btn btn--small row__more" onClick={() => onPage(id)}>
            All {program.majors} majors here
            <Icon name="right" size={14} />
          </button>
          <button type="button" className="btn btn--small" disabled={full && !pinned} onClick={() => onCompare(id)}>
            {pinned ? 'Remove from compare' : full ? 'Compare limit reached' : 'Add to compare'}
          </button>
        </div>
      )}
    </li>
  )
})

function Plot({ scale, width, height, us, year1, year4, step }: {
  scale: Scale
  width: number
  height: number
  us: number | null
  year1: number | null
  year4: number | null
  step: number | null
}) {
  const x = (pay: number): number => along(pay, scale, PAD, width - PAD)
  const y = height / 2
  return (
    <svg width={width} height={height}>
      <line className="track" x1="0" x2={width} y1={y} y2={y} />
      {us !== null && <line className="us-mark" x1={x(us)} x2={x(us)} y1="0" y2={height} />}
      {year1 !== null && year4 !== null && <line className="join" x1={x(year1)} x2={x(year4)} y1={y} y2={y} />}
      {year1 !== null && <Dot step="year1" x={x(year1)} y={y} r={3.5} />}
      {year4 !== null && <Dot step={step} r={7} x={x(year4)} y={y} />}
    </svg>
  )
}
