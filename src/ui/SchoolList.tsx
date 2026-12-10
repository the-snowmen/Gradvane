import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import type { WorkPay } from '../data/types'
import { FLAGS, along, apart, countTicks, flags } from '../lib/axis'
import { COLUMNS, LAST, LAST_CHOICES, LAST_FOR_ALL, LAST_UNITS, orderKey, orderName, pressed, type Column, type Last, type Order } from '../lib/order'
import { dollars, hundreds, listScale, money, shortMoney, stepOf, type Scale } from '../lib/pay'
import { hasFigure, shortName, type Near } from '../lib/programs'
import { aboutCount, aboveLine, campusLine, milesText } from '../lib/wording'
import { Dot } from './Dot'

const PAD = 10

interface Props {
  near: readonly Near[]
  /** No major is picked: how many of each school's majors are above the US median, in place of pay. */
  all?: boolean
  order: Order
  onOrder: (order: Order) => void
  /** What the last column shows, and a new choice for it. */
  last: Last
  onLast: (last: Last) => void
  us: number | null
  /** Pay of young graduates in the state a search starts from, with the state's code. */
  work: WorkPay | null
  state: string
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
export function SchoolList({ near, all = false, order, onOrder, last, onLast, us, work, state, whole, narrow, selected, pointed, onSelect, onPoint, onPage }: Props) {
  const width = narrow ? 116 : 150
  const boxRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  const scale = useMemo((): Scale | null => {
    const pays = near.flatMap((program) => (program.year4 === null ? [] : [program.year4, program.year1 ?? program.year4]))
    if (pays.length === 0) return null
    if (us !== null) pays.push(us)
    if (work) pays.push(work.median - work.margin, work.median + work.margin)
    return listScale(pays)
  }, [near, us, work])

  // The bars of the list of all majors are as long as the count of majors with earnings: the longest fills the column.
  const most = useMemo(() => (all ? Math.max(0, ...near.map((program) => program.compared)) : 0), [near, all])

  // A school pressed on the map comes into view in the list. A list that has just
  // opened stays at its top.
  const seen = useRef(selected)
  useEffect(() => {
    if (seen.current === selected) return
    seen.current = selected
    const row = selected ? listRef.current?.querySelector(`[data-row="${selected}"]`) : null
    const box = boxRef.current
    if (!row || !box) return
    // A row out of sight comes to the middle, where the rows around it show too.
    const [at, view] = [row.getBoundingClientRect(), box.getBoundingClientRect()]
    if (at.top < view.top + 40 || at.bottom > view.bottom) row.scrollIntoView({ block: 'center' })
  }, [selected])

  // A new order starts at its first school.
  const sorted = orderKey(order)
  useEffect(() => {
    if (boxRef.current) boxRef.current.scrollTop = 0
  }, [sorted])

  const head = (by: Column, mark?: number, over?: string, unit?: string | null) => <Head by={by} mark={mark} over={over} unit={unit ?? undefined} order={order} onOrder={onOrder} />

  return (
    <div className={`rows${narrow ? ' rows--narrow' : ''}${all ? ' rows--count' : ''}`} ref={boxRef}>
      <div className="row row--head" role="group" aria-label="Order of the list">
        {narrow ? <span>School</span> : head('name')}
        {!narrow && head(whole ? 'state' : 'miles')}
        {all ? most > 0 ? <CountAxis most={most} width={width} /> : <span /> : scale ? <Axis scale={scale} width={width} us={us} work={work} state={state} short={narrow} /> : <span />}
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
            all={all}
            most={most}
            step={program.year4 === null ? null : stepOf(program.year4)}
            last={last}
            scale={scale}
            width={width}
            us={us}
            work={work}
            narrow={narrow}
            on={program.id === selected}
            pointed={program.id === pointed}
            onSelect={onSelect}
            onPoint={onPoint}
            onPage={onPage}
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
              <circle className="plain" cx={14 - mark} cy="6.5" r={mark} />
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
  return last === 'in_state' ? `${value}%` : last === 'net' || last === 'debt' || last === 'debt_all' ? hundreds(value) : dollars(value)
}

/** The figure of the last column in words, for a screen reader and for the second line on a phone. */
const SPOKEN: Readonly<Record<Last, (figure: string) => string>> = {
  in_state: (figure) => `${figure} work in state`,
  net: (figure) => `net price ${figure}`,
  debt: (figure) => `debt for this major ${figure}`,
  debt_all: (figure) => `debt for all majors ${figure}`,
  tuition_in: (figure) => `in-state tuition ${figure}`,
  tuition_out: (figure) => `out-of-state tuition ${figure}`,
}

/** The height of a choice in the menu and of what is around them, in pixels: where the menu opens depends on how tall it is. */
const MENU = { choice: 31, around: 10 }

/** The button beside the last column's name. It opens the choices of what the column shows. */
function LastMenu({ last, choices, onLast }: { last: Last; /** The figures the list can show: fewer when no major is picked. */ choices: readonly Last[]; onLast: (last: Last) => void }) {
  // Where the open menu is, from the top and the right of the window. Null when it is closed.
  const [spot, setSpot] = useState<{ top: number; right: number } | null>(null)
  const open = spot !== null
  const boxRef = useRef<HTMLSpanElement>(null)
  const menuRef = useRef<HTMLSpanElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const setOpen = (next: boolean) => {
    const at = buttonRef.current?.getBoundingClientRect()
    if (!next || !at) return setSpot(null)
    // Under the button, or over it when the window ends first.
    const tall = choices.length * MENU.choice + MENU.around
    const under = at.bottom + 4
    setSpot({ top: under + tall > window.innerHeight - 8 ? Math.max(8, at.top - 4 - tall) : under, right: window.innerWidth - at.right })
  }

  // A press anywhere else closes it, and so does a window that changes size under it.
  useEffect(() => {
    if (!open) return
    const onDown = (event: PointerEvent) => !boxRef.current?.contains(event.target as Node) && !menuRef.current?.contains(event.target as Node) && setSpot(null)
    const onResize = () => setSpot(null)
    document.addEventListener('pointerdown', onDown)
    window.addEventListener('resize', onResize)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      window.removeEventListener('resize', onResize)
    }
  }, [open])
  // An open menu starts on the choice that is shown.
  useEffect(() => {
    if (open) menuRef.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus()
  }, [open])

  const close = () => {
    setOpen(false)
    buttonRef.current?.focus()
  }
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') return close()
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    if (!step) return
    event.preventDefault()
    const offered = [...(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? [])]
    offered.at((offered.indexOf(document.activeElement as HTMLElement) + step) % offered.length)?.focus()
  }

  return (
    <span className="colpick" ref={boxRef} onKeyDown={onKeyDown}>
      <button type="button" className="colpick__open" ref={buttonRef} aria-haspopup="menu" aria-expanded={open} aria-label="Change what this column shows" title="Change what this column shows" onClick={() => setOpen(!open)}>
        <svg width="9" height="6" viewBox="0 0 9 6" aria-hidden="true">
          <path d="M1 1l3.5 3.5L8 1" />
        </svg>
      </button>
      {/* On the page, not in the list: a list of a few rows is shorter than the menu and would cut it off. Its key presses still reach the handler above. */}
      {spot &&
        createPortal(
          <span className="colmenu" ref={menuRef} role="menu" aria-label="What the last column shows" style={spot}>
            {choices.map((choice) => (
              <button
                key={choice}
                type="button"
                role="menuitemradio"
                aria-checked={choice === last}
                onClick={() => {
                  onLast(choice)
                  close()
                }}
              >
                {LAST_CHOICES[choice]}
              </button>
            ))}
          </span>,
          document.body,
        )}
    </span>
  )
}

/**
 * The name of the mark for the major's median over all schools. Not "US": the card of pay
 * in a state has a US figure of its own, for other people.
 */
const ALL_SCHOOLS = 'All schools'

/** A mark of the scale with its name: pay in the state, or the major's median over all schools. */
interface Named {
  of: 'state' | 'us'
  text: string
  x: number
  pay: number
}

function Axis({ scale, width, us, work, state, short }: { scale: Scale; width: number; us: number | null; work: WorkPay | null; state: string; short: boolean }) {
  const say = short ? shortMoney : money
  const x = (pay: number): number => along(pay, scale, PAD, width - PAD)
  const stateMark: Named | null = work ? { of: 'state', text: `${state} ${say(work.median)}`, x: x(work.median), pay: work.median } : null
  const usMark: Named | null = us === null ? null : { of: 'us', text: `${ALL_SCHOOLS} ${say(us)}`, x: x(us), pay: us }
  // Two names: each hangs from its own mark, on a line of its own. They run out to the left, where the row of headings is empty.
  const two = stateMark && usMark ? flags([stateMark, usMark]) : null
  // One name alone sits over its mark. Its width is that of the words at the size they are set in.
  const one = two ? null : (stateMark ?? usMark)
  const alone = one && apart([{ text: one.text, x: one.x, width: (one.pay >= 99_500 ? 6 : 0) + (short ? 45 : 59) + (one.of === 'us' ? 47 : 0) }], -30, width + 6)[0]
  const height = two ? FLAGS.height : 32
  const nameClass = (of: 'state' | 'us'): string => (of === 'state' ? 'mark-name mark-name--state' : 'mark-name')
  return (
    <svg width={width} height={height} aria-hidden="true">
      {two?.map(({ mark, top }) => (
        <line key={mark.of} className={mark.of === 'state' ? 'state-mark' : 'us-mark'} x1={mark.x} x2={mark.x} y1={top} y2={height} />
      ))}
      {scale.ticks.map((tick) => (
        <text key={tick} className="tick" x={along(tick * 1000, scale, PAD, width - PAD)} y={two ? FLAGS.ticks : 28}>
          ${tick}k
        </text>
      ))}
      {two?.map(({ mark, y }) => (
        <text key={mark.of} className={`${nameClass(mark.of)} mark-name--flag`} x={mark.x - 5} y={y}>
          {mark.text}
        </text>
      ))}
      {one && alone && (
        <text className={nameClass(one.of)} x={alone.x} y="11">
          {alone.text}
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
  program: Near
  all: boolean
  /** The most majors with earnings any school listed has, for the bars of all majors. */
  most: number
  step: number | null
  last: Last
  scale: Scale | null
  width: number
  us: number | null
  work: WorkPay | null
  narrow: boolean
  on: boolean
  pointed: boolean
  onSelect: (id: string) => void
  onPoint: (id: string | null) => void
  onPage: (id: string) => void
}

const Row = memo(function Row({ program, all, most, step, last, scale, width, us, work, narrow, on, pointed, onSelect, onPoint, onPage }: RowProps) {
  const { id, year1, year4 } = program
  const figure = lastText(program, last)
  const name = shortName(program.name)
  const miles = program.miles === null ? null : milesText(program.miles)
  const where = miles === null ? program.state : `${miles} ${miles === '1' || miles === '<1' ? 'mile' : 'miles'}`
  const covers = campusLine(program, all)
  // A pressed school has a link to its page under its name.
  const height = (narrow ? 48 : 25) + (covers ? (narrow ? 14 : 17) : 0) + (on ? 18 : 0)
  const first = year4 === null ? null : year1

  const spoken = [
    name,
    miles === null ? program.state : `${miles === '<1' ? 'under 1' : miles} ${miles === '1' || miles === '<1' ? 'mile' : 'miles'}`,
    ...(all
      ? [aboveLine(program), `${program.majors} ${program.majors === 1 ? 'major' : 'majors'}`]
      : [year4 === null ? 'earnings not shown' : `${money(year4)} 4 years out`, first !== null && `${money(first)} 1 year out`]),
    figure && SPOKEN[last](figure),
    !all && year4 !== null && program.counted !== null && aboutCount(program.counted),
    covers,
  ]

  return (
    <li className={on ? 'has-more' : undefined}>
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
              {where}
              {figure && ` · ${SPOKEN[last](figure)}`}
            </small>
          )}
          {covers && <small>{covers}</small>}
          {on && <span className="row__room" />}
        </span>
        {!narrow && <span className="num">{miles ?? program.state}</span>}
        {all ? most > 0 ? <Bar program={program} most={most} width={width} height={height} /> : <span /> : scale ? <Plot scale={scale} width={width} height={height} us={us} work={work} year1={first} year4={year4} step={step} /> : <span />}
        {!all && !narrow && (first === null ? <span className="num dim">–</span> : <span className="num">{money(first)}</span>)}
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
          <span className="num dim">Not shown</span>
        ) : (
          <span className="num pay">
            {money(year4)}
            {narrow && first !== null && <small>{money(first)}</small>}
          </span>
        )}
        {!narrow && (figure === null ? <span className="num dim">–</span> : <span className="num">{figure}</span>)}
      </button>
      {on && (
        <button type="button" className="row__more" onClick={() => onPage(id)}>
          All {program.majors} majors here ›
        </button>
      )}
    </li>
  )
})

function Plot({ scale, width, height, us, work, year1, year4, step }: {
  scale: Scale
  width: number
  height: number
  us: number | null
  work: WorkPay | null
  year1: number | null
  year4: number | null
  step: number | null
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
          <circle className="plain" cx={x(year1)} cy={y} r="3" />
        </>
      )}
      {year4 !== null && <Dot step={step} r={7} x={x(year4)} y={y} />}
    </svg>
  )
}
