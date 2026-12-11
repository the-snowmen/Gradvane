import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'

import { loadAreas, loadBase, loadCosts, loadPay, loadUsWork, loadWork, type Base } from './data/load'
import type { Areas, ListCost, Major, Pay, Place, StateWork, UsWork } from './data/types'
import { allCsv, listCsv, listFileName } from './lib/csv'
import { US48, circle } from './lib/geo'
import { inOrder, lastFor, menuOrders, orderFor } from './lib/order'
import { shortMoney } from './lib/pay'
import { areaOf, stateOf, townOf } from './lib/placeSearch'
import { saveText } from './lib/save'
import { ALL_MAJORS, WHOLE_US, everySchool, hasFigure, longerDistance, measured, programsOf, rated, shortName, within, type Near } from './lib/programs'
import { useTheme } from './lib/theme'
import { START, hides, isWhole, readState, writeState, type AppState } from './lib/urlState'
import { CHART_QUERY, NARROW_QUERY, SHEET_QUERY, useMediaQuery } from './lib/useMediaQuery'
import { sheetVisible, useSheetDrag } from './lib/useSheetDrag'
import { useSize } from './lib/useSize'
import { valueOf } from './lib/spread'
import { AWAY, CAUSE, CAUSE_WHY, SCORECARD, acrossLine, allCountStats, allSheetStats, awayLine, countStats, sheetStats, coversLine, figureNotes, noWorkLine, offerLine, rateNote, rateSummary, spreadTitle, usFigure } from './lib/wording'
import { MapView, type Inset } from './map/MapView'
import { ALL_NAME, Fields } from './ui/Fields'
import { FilterSheet } from './ui/FilterSheet'
import { Finder } from './ui/Finder'
import { Icon } from './ui/Icon'
import { InfoPage, isInfo, type Info } from './ui/InfoPage'
import { CountKey, PayKey } from './ui/Key'
import { PanelFoot } from './ui/PanelFoot'
import { PageMenu, PanelHead } from './ui/PanelHead'
import { RateChart } from './ui/RateChart'
import { SpreadChart } from './ui/SpreadChart'
import { Rich } from './ui/Rich'
import { SchoolList } from './ui/SchoolList'
import { SchoolPage } from './ui/SchoolPage'
import { StateCard } from './ui/StateCard'
import { Stats } from './ui/Stats'

/** The height of the key over the map, with the gap above it. */
const KEY = 64
const NOTHING: readonly Near[] = []

export function App() {
  const { theme, choice: themeChoice, choose: chooseTheme } = useTheme()
  const sheetLayout = useMediaQuery(SHEET_QUERY)
  const narrow = useMediaQuery(NARROW_QUERY)
  const chartRoom = useMediaQuery(CHART_QUERY)
  const sheet = useSheetDrag(sheetLayout)

  const [state, setState] = useState<AppState>(() => readState(window.location.hash))
  const change = useCallback((part: Partial<AppState>) => setState((now) => ({ ...now, ...part })), [])
  useEffect(() => {
    const hash = writeState(state)
    if (hash !== window.location.hash) window.history.replaceState(null, '', hash)
  }, [state])
  useEffect(() => {
    const onHash = () => setState(readState(window.location.hash))
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  // ---- data ------------------------------------------------------------------ //
  const [base, setBase] = useState<Base | null>(null)
  const [pay, setPay] = useState<{ major: string; rows: Pay[] } | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let gone = false
    loadBase().then(
      (loaded) => !gone && setBase(loaded),
      () => !gone && setFailed(true),
    )
    return () => {
      gone = true
    }
  }, [attempt])

  // No major is picked: every school, whatever it teaches, with how many of its majors are above the US median.
  const allMajors = state.major === ALL_MAJORS
  // An address can name a major that does not exist.
  const major: Major | null = allMajors ? null : base && (base.majors.find((found) => found.id === state.major) ?? base.majors.find((found) => found.id === START.major) ?? null)
  const majorId = major?.id
  useEffect(() => {
    if (!majorId) return
    let gone = false
    loadPay(majorId).then(
      (rows) => !gone && setPay({ major: majorId, rows }),
      () => !gone && setFailed(true),
    )
    return () => {
      gone = true
    }
  }, [majorId, attempt])

  // ---- what is near ------------------------------------------------------------ //
  const { from, miles } = state
  const whole = isWhole(state)

  // Pay of young graduates in the state a search starts from. Each state has a file of its own, kept once it is read.
  const stateCode = from ? stateOf(from) : ''
  // The card is about one major, so all majors have none.
  const hasWork = base !== null && !allMajors && !whole && stateCode in base.states.states
  const [works, setWorks] = useState<Record<string, StateWork>>({})
  // What the card sets the state beside: the same people in all states together, and the price levels of metro areas.
  const [beside, setBeside] = useState<{ us: UsWork; areas: Areas } | null>(null)
  const workRead = stateCode in works && beside !== null
  useEffect(() => {
    if (!hasWork || workRead) return
    let gone = false
    Promise.all([loadWork(stateCode), loadUsWork(), loadAreas()]).then(
      ([figures, us, areas]) => {
        if (gone) return
        setWorks((now) => ({ ...now, [stateCode]: figures }))
        setBeside({ us, areas })
      },
      () => !gone && setFailed(true),
    )
    return () => {
      gone = true
    }
  }, [hasWork, workRead, stateCode, attempt])
  // Whether the card shows its details. Kept while the page is open.
  const [details, setDetails] = useState(false)
  // On a phone: whether the chip of pay in the state is open, and the field over the list, and the sheet of order and filter.
  const [chipOpen, setChipOpen] = useState(false)
  const [searching, setSearching] = useState(false)
  const [filtering, setFiltering] = useState(false)
  const hide = hides(state)
  // Tuition and net price of every school are one file, read when the last column first shows one of them.
  // A phone has no column for it and keeps the share who work in state. The address keeps the choice.
  // With all majors it shows a figure of the whole school: the net price, unless another one was chosen.
  const last = useMemo(() => lastFor(narrow ? START.last : state.last, allMajors), [narrow, state.last, allMajors])
  const needsCosts = last !== 'in_state' && last !== 'debt'
  const [costs, setCosts] = useState<Map<string, ListCost> | null>(null)
  useEffect(() => {
    if (!needsCosts || costs) return
    let gone = false
    loadCosts().then(
      (loaded) => !gone && setCosts(loaded),
      () => !gone && setFailed(true),
    )
    return () => {
      gone = true
    }
  }, [needsCosts, costs, attempt])
  const programs = useMemo(
    () => (!base ? null : allMajors ? everySchool(base.schools, costs) : pay && pay.major === majorId ? programsOf(pay.rows, base.schools, costs) : null),
    [base, allMajors, pay, majorId, costs],
  )
  // The list waits for the state's pay, so its scale does not move when the pay arrives.
  const listReady = programs !== null && (major !== null || allMajors) && (!hasWork || workRead)
  const all = useMemo(() => programs && measured(programs, from), [programs, from])
  const byId = useMemo(() => new Map((all ?? []).map((program) => [program.id, program])), [all])
  const area = useMemo(() => (all ? within(all, whole ? null : miles) : NOTHING), [all, whole, miles])
  // A longer distance is offered for more schools with pay. All majors have no pay to look for.
  const offer = useMemo(() => (all && !whole && !allMajors ? longerDistance(all, miles) : null), [all, whole, allMajors, miles])

  // The field over the list can narrow it to one state.
  const [focus, setFocus] = useState<string | null>(null)
  const [found, setFound] = useState<string | null>(null)
  const near = useMemo(() => (focus ? area.filter((program) => program.state === focus) : area), [area, focus])
  // The map keeps an order of its own, so its dots stay where they are when the list is sorted.
  const order = orderFor(state.order, whole, last, allMajors)
  const shown = useMemo(() => (hide ? near.filter((program) => hasFigure(program, allMajors)) : near), [near, hide, allMajors])
  const mapped = useMemo(() => (hide ? area.filter((program) => hasFigure(program, allMajors)) : area), [area, hide, allMajors])
  const listed = useMemo(() => inOrder(shown, order), [shown, order])
  const colleges = useMemo(() => (all && base ? rated(all, base.states.states) : []), [all, base])

  // The chart over the list: the schools its bars count, and the ones in the list as dots.
  // For the admission rate they are the schools the admission view counts. With every school listed there are bars only.
  const counted = useMemo(
    () => (state.spread === 'admits' ? colleges : (all ?? NOTHING).filter((program) => valueOf(program, state.spread) !== null)),
    [state.spread, colleges, all],
  )
  const dotted = useMemo(() => {
    if (whole && !focus) return null
    const ids = new Set(counted.map((program) => program.id))
    return shown.filter((program) => ids.has(program.id))
  }, [whole, focus, counted, shown])

  const filedUnder = useCallback(
    (program: Near): string | null => (major && major.codes.length > 1 && program.year4 !== null ? (major.codes.find(([code]) => code === program.code)?.[1] ?? null) : null),
    [major],
  )

  const [pointed, setPointed] = useState<string | null>(null)
  // A page about the app itself. Its link back returns to what was open before it, and the map stays on that.
  // The chart by admission rate needs one pay figure for each college, so all majors have the list only.
  const rate = state.view === 'rate' && !allMajors
  const info = isInfo(state.view) ? state.view : null
  const [before, setBefore] = useState<'near' | 'rate' | 'school'>('near')
  const viewed = isInfo(state.view) ? before : state.view
  const openInfo = useCallback(
    (to: Info) => {
      if (!isInfo(state.view)) setBefore(state.view)
      change({ view: to })
    },
    [state.view, change],
  )
  const select = useCallback((id: string) => setState((now) => ({ ...now, school: now.school === id ? null : id })), [])
  const openPage = useCallback((id: string) => setState((now) => ({ ...now, view: 'school', school: id })), [])
  /** A new place, or none: a place from the whole US starts at 100 miles. */
  const startFrom = useCallback(
    (place: Place | null) =>
      setState((now) => ({
        ...now,
        from: place,
        miles: place && now.miles === WHOLE_US ? START.miles : now.miles,
      })),
    [],
  )

  // ---- what the map must keep clear of ------------------------------------------ //
  // On a wide screen the panel can be put away, so the map has the whole window. Not kept: it is back on the next visit.
  const [folded, setFolded] = useState(false)
  const panelRef = useRef<HTMLElement>(null)
  // The panel's width comes from the window's (app.css), so it is measured rather than known here.
  const panelWidth = useSize(panelRef).width
  // The focus moves to the button that undoes it, as the pressed one is gone. Not on the first draw.
  const foldRef = useRef<HTMLButtonElement>(null)
  const unfoldRef = useRef<HTMLButtonElement>(null)
  const foldSeen = useRef(folded)
  useEffect(() => {
    if (foldSeen.current === folded) return
    foldSeen.current = folded
    ;(folded ? unfoldRef : foldRef).current?.focus()
  }, [folded])
  const [height, setHeight] = useState(window.innerHeight)
  useEffect(() => {
    const onResize = () => setHeight(window.innerHeight)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  // Pulled all the way up, the sheet leaves too little of the map to fit anything in.
  const shownSheet = sheetVisible(sheet.detent === 'full' ? 'half' : sheet.detent, height)
  const inset = useMemo((): Inset => (sheetLayout ? { top: 80, left: 0, bottom: shownSheet } : { top: KEY, left: folded ? 0 : panelWidth, bottom: 0 }), [sheetLayout, shownSheet, folded, panelWidth])

  const changeRef = useRef<HTMLDialogElement>(null)
  const [openField, setOpenField] = useState<'major' | 'from' | null>(null)
  // A spot on the map is being picked to search near: from the last row under the places.
  const [picking, setPicking] = useState(false)
  useEffect(() => {
    if (!sheetLayout) changeRef.current?.close()
  }, [sheetLayout])

  const town = from ? townOf(from) : ''
  // Pay in one state says little beside a school in another, so the whole US has none.
  const work = hasWork && major ? (works[stateCode]?.[major.id] ?? null) : null
  const stateName = base?.states.states[stateCode]?.name ?? AWAY[stateCode] ?? stateCode
  const page = viewed === 'school' && state.school ? (base?.schools.get(state.school) ?? null) : null
  const where = whole ? 'Whole US' : `${miles} miles from ${from!.label}`
  const focusName = focus ? (base?.states.states[focus]?.name ?? AWAY[focus]?.replace(/^the /, '') ?? focus) : null
  const away = whole && !page ? awayLine(mapped) : null

  // What the map draws and keeps in view.
  const pageSchool = useMemo((): Near[] => {
    if (!page) return NOTHING as Near[]
    const own = byId.get(page.id)
    return [
      own ?? {
        ...page,
        code: '',
        year1: null,
        year4: null,
        counted: null,
        in_state: null,
        debt: null,
        miles: null,
      },
    ]
  }, [page, byId])
  const ring = useMemo(() => (from && !whole && !page ? circle(from, miles) : null), [from, whole, miles, page])
  const area48 = useMemo(() => (page ? circle(page, 100, 24) : (ring ?? US48)), [page, ring])

  const fields = base && (major || allMajors) && (
    <Fields
      base={base}
      major={major}
      from={from}
      miles={miles}
      // The admission view stays open for another major. All majors have none, to stay in or to come back to.
      onMajor={(id) => setState((now) => ({ ...now, major: id, view: now.view === 'rate' && id !== ALL_MAJORS && now.major !== ALL_MAJORS ? 'rate' : 'near' }))}
      onFrom={(place) => {
        setPicking(false)
        setState((now) => ({ ...now, view: now.view === 'rate' ? 'rate' : 'near' }))
        startFrom(place)
      }}
      onMiles={(next) => change({ miles: next })}
      // On a phone the map is under the dialog and the sheet: both make way for it.
      onSpot={() => {
        setPicking(true)
        if (!sheetLayout) return
        changeRef.current?.close()
        sheet.setDetent('peek')
      }}
      onOpen={setOpenField}
    />
  )

  const head = <PanelHead theme={themeChoice} onTheme={chooseTheme} onInfo={openInfo} tools={!sheetLayout} onHide={() => setFolded(true)} hideRef={foldRef} />
  const tabs = !allMajors && (
    <div className="tabs" role="group" aria-label="View">
      <button type="button" className="tab" aria-pressed={state.view === 'near'} onClick={() => change({ view: 'near' })}>
        {whole ? 'Whole US' : `Near ${town}`}
      </button>
      <button type="button" className="tab" aria-pressed={state.view === 'rate'} onClick={() => change({ view: 'rate' })}>
        By admission rate
      </button>
    </div>
  )

  // What the dots mean: over the map, or in the sheet on a phone.
  const keyOf = (schools: readonly Near[], over = false) =>
    !allMajors ? (
      <PayKey near={schools} note={page ? null : away} over={over} />
    ) : page ? null : (
      <CountKey near={schools} title={whole ? 'Schools in the whole US' : `Schools within ${miles} miles of ${town}`} note={away} over={over} />
    )
  // What the button back from a page names: the list it returns to.
  const listName = `${major?.name ?? ALL_NAME}${whole ? ', whole US' : ` near ${town}`}`
  const download =
    listed.length > 0
      ? () => saveText(listFileName(major ?? { name: ALL_NAME }, [focusName, where].filter(Boolean).join(' ')), major ? listCsv(listed, major, last) : allCsv(listed, last))
      : null
  // The admission view says it on the chart, so a notes' first points are of its own.
  const notes = rate && major ? [rateNote(major), `Source: ${SCORECARD}. More on the Data page.`] : figureNotes({ all: allMajors, state: work ? stateName : null, last })
  const [why, setWhy] = useState(false)

  const stateCard = base && major && work && beside && from && (
    <StateCard
      major={major}
      work={work}
      us={usFigure(major, work, beside.us)}
      state={base.states.states[stateCode]}
      code={stateCode}
      area={areaOf(from, beside.areas)}
      open={details}
      onOpen={setDetails}
    />
  )
  const finder = base && (
    <Finder
      base={base}
      major={major}
      programs={byId}
      value={focusName ?? (found && found === state.school ? shortName(base.schools.get(found)?.name ?? '') : '')}
      onState={(code) => {
        setFocus(code)
        setFound(null)
      }}
      onSchool={(id) => {
        setFocus(null)
        setFound(id)
        const program = byId.get(id)
        const inList = program && area.includes(program) && (!hide || hasFigure(program, allMajors))
        if (inList) change({ school: id })
        else openPage(id)
      }}
      onClear={() => {
        setFocus(null)
        setFound(null)
      }}
    />
  )
  const hideName = allMajors ? 'Hide schools with nothing to compare' : 'Hide schools without pay'

  // On a phone the sheet starts with the counts and pay in the state, then the views and the buttons over the list.
  const usPay = major && work && beside ? usFigure(major, work, beside.us) : null
  const findOpen = searching || focus !== null || found !== null
  const sheetTop = (major || allMajors) && (
    <>
      <div className="sumline">
        <Stats stats={allMajors ? allSheetStats(near) : sheetStats(near)} className="stats--sheet" testId={rate ? undefined : 'count'} />
        {stateCard && work && (
          <button type="button" className="chip chip--button" aria-expanded={chipOpen} onClick={() => setChipOpen(!chipOpen)}>
            {stateCode} {shortMoney(work.median)}
            {/* "All states", as on the line it opens: "US" would read as the figure of all US graduates. */}
            {usPay && ` · all states ${shortMoney(usPay.median)}`}
          </button>
        )}
      </div>
      {sheet.detent === 'peek' && keyOf(mapped)}
      {chipOpen && stateCard}
      <div className="sheetbar">
        {!allMajors && (
          <div className="seg seg--tabs" role="group" aria-label="View">
            <button type="button" aria-pressed={state.view === 'near'} onClick={() => change({ view: 'near' })}>
              {whole ? 'Whole US' : `Near ${town}`}
            </button>
            <button type="button" aria-pressed={state.view === 'rate'} onClick={() => change({ view: 'rate' })}>
              By admission rate
            </button>
          </div>
        )}
        <span className="sheetbar__space" />
        {!rate && area.length > 0 && (
          <>
            <button type="button" className={findOpen ? 'btn btn--icon is-open' : 'btn btn--icon'} aria-label="Find a school or a state" title="Find a school or a state" aria-expanded={findOpen} onClick={() => setSearching(!searching)}>
              <Icon name="search" />
            </button>
            <button type="button" className="btn" onClick={() => setFiltering(true)}>
              <Icon name="filter" />
              Filter
            </button>
          </>
        )}
      </div>
    </>
  )

  const nearView = base && (major || allMajors) && (
    <>
      {!sheetLayout && <Stats stats={allMajors ? allCountStats(near) : countStats(near)} testId="count" />}
      {major && coversLine(major, near) && (
        <p className="covers">
          <Rich text={coversLine(major, near)!} />
        </p>
      )}
      {sheetLayout && !from && (
        <div className="card offer">
          <span>Add a town to see only the schools near it.</span>
          <button type="button" className="btn" onClick={() => changeRef.current?.showModal()}>
            Add a town
          </button>
        </div>
      )}
      {offer && (
        <div className="card offer">
          <span>{offerLine(offer)}</span>
          <button type="button" className="btn" onClick={() => change({ miles: offer.miles })}>
            Go to {offer.miles} miles
          </button>
        </div>
      )}
      {!sheetLayout && stateCard}
      {major && !work && !whole && from && <p className="covers no-work">{noWorkLine(major, stateName, hasWork)}</p>}
      {major?.across && whole && !focus && (
        <p className="say say--across">
          <Rich text={acrossLine(major.across)} />
        </p>
      )}
      {major?.across && chartRoom && all && (
        <SpreadChart
          measure={state.spread}
          onMeasure={(next) => change({ spread: next })}
          all={all}
          counted={counted}
          listed={dotted}
          us={state.spread === 'admits' ? null : major.us[state.spread]}
          title={spreadTitle(counted.length)}
          dotsName={focus ? 'In the list' : `Near ${town}`}
          shown={pointed ?? state.school}
          onSelect={select}
          onPoint={setPointed}
        />
      )}
      {area.length > 0 && !sheetLayout && (
        <div className="tools">
          {finder}
          <label>
            <input type="checkbox" checked={hide} onChange={(event) => change({ hide: event.target.checked })} />
            {hideName}
          </label>
        </div>
      )}
      {area.length > 0 && sheetLayout && findOpen && <div className="tools">{finder}</div>}
      {near.length > 0 && shown.length === 0 && (
        <p className="say">{allMajors ? 'No school here has a major with earnings to compare, so there is nothing left to list.' : 'No school here shows pay, so there is nothing left to list.'}</p>
      )}
      {focus && near.length === 0 && !allMajors && (
        <p className="say">
          No school in {focusName} has data for it
          {whole ? '' : ` within ${miles} miles`}.
        </p>
      )}
      {shown.length > 0 && (
        <SchoolList
          near={listed}
          all={allMajors}
          order={order}
          onOrder={(next) => change({ order: next })}
          last={last}
          // An order by the figure that leaves the column goes with it.
          onLast={(next) => setState((now) => ({ ...now, last: next, order: orderFor(now.order, whole, next, allMajors) }))}
          us={major?.us.year4 ?? null}
          whole={whole}
          narrow={narrow}
          selected={state.school}
          pointed={pointed}
          onSelect={select}
          onPoint={setPointed}
          onPage={openPage}
        />
      )}
    </>
  )

  const summary = major && rateSummary(colleges.length, major.admission.groups)
  const rateView = major && summary && (
    <>
      {'stats' in summary ? (
        <Stats stats={summary.stats} className="stats--rate" testId="count" />
      ) : (
        <p className="say" role="status" data-testid="count">
          {summary.line}
        </p>
      )}
      {colleges.length > 0 && (
        <RateChart
          colleges={colleges}
          groups={major.admission.groups}
          miles={whole ? null : miles}
          narrow={narrow}
          selected={state.school}
          pointed={pointed}
          filedUnder={filedUnder}
          onSelect={select}
          onPoint={setPointed}
        />
      )}
      {sheetLayout && <PayKey near={shown} />}
      {colleges.length > 0 && (
        <div className="cause">
          <p>
            {CAUSE}{' '}
            <button type="button" className="btn btn--quiet btn--small" aria-expanded={why} onClick={() => setWhy(!why)}>
              Why
              <Icon name={why ? 'up' : 'down'} size={14} />
            </button>
          </p>
          {why && <p className="cause__why">{CAUSE_WHY}</p>}
        </div>
      )}
    </>
  )

  return (
    <div
      className={folded && !sheetLayout ? 'stage is-folded' : 'stage'}
      // On a phone the map's credits rest on the sheet and move with it.
      style={sheetLayout ? ({ '--sheet-shown': `${sheet.creditsInset}px` } as CSSProperties) : undefined}
      data-dragging={sheetLayout && sheet.dragging ? '' : undefined}
    >
      <MapView
        theme={theme}
        place={page ? null : from}
        ring={ring}
        area={area48}
        near={page ? pageSchool : mapped}
        all={allMajors}
        focus={page ? null : focus}
        selected={page ? null : state.school}
        pointed={page ? null : pointed}
        filedUnder={filedUnder}
        inset={inset}
        onSelect={page ? () => {} : select}
        onPoint={setPointed}
        onStart={(place) => {
          setPicking(false)
          setState((now) => ({
            ...now,
            view: now.view === 'rate' ? 'rate' : 'near',
          }))
          startFrom(place)
        }}
        tip={!sheetLayout}
        picking={picking}
        onCancelPick={() => setPicking(false)}
      />
      {!sheetLayout && keyOf(page ? pageSchool : mapped, true)}

      {sheetLayout && (
        <header className="summary">
          <span>
            <b>{page ? shortName(page.name) : (major?.name ?? (allMajors ? ALL_NAME : 'Gradvane'))}</b>
            <span>{page ? 'All majors' : whole ? 'Whole US' : `Near ${from!.label} · ${miles} miles`}</span>
          </span>
          <span className="summary__tools">
            <button type="button" className="btn" disabled={!fields} onClick={() => changeRef.current?.showModal()}>
              Change
            </button>
            <PageMenu theme={themeChoice} onTheme={chooseTheme} onInfo={openInfo} />
          </span>
        </header>
      )}

      {folded && !sheetLayout && (
        <button type="button" className="btn unfold" ref={unfoldRef} onClick={() => setFolded(false)}>
          <Icon name="panel" />
          Show list
        </button>
      )}
      <main className="panel" ref={panelRef} data-detent={sheet.detent} style={sheet.style} hidden={folded && !sheetLayout}>
        {sheetLayout && (
          <button
            type="button"
            className="grab"
            aria-label={sheet.detent === 'full' ? 'Lower the list' : 'Raise the list'}
            onPointerDown={sheet.onGrabPointerDown}
            onClick={sheet.onGrabClick}
            onKeyDown={sheet.onGrabKeyDown}
          />
        )}
        <div className="panel__body">
          {head}
          {info ? (
            <InfoPage
              page={info}
              back={page ? shortName(page.name) : major || allMajors ? listName : 'the list'}
              onBack={() => change({ view: page ? 'school' : viewed })}
              onGo={openInfo}
            />
          ) : page && base && (major || allMajors) ? (
            <SchoolPage
              base={base}
              school={page}
              back={listName}
              narrow={narrow}
              onBack={() => change({ view: 'near' })}
              onData={() => openInfo('data')}
              onMajor={(id) => {
                setFocus(null)
                change({ major: id, view: 'near' })
              }}
            />
          ) : (
            <>
              {!sheetLayout && fields}
              {failed && !listReady ? (
                <div className="card offer" role="alert">
                  <span>The data did not load. Check the connection.</span>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      setFailed(false)
                      setAttempt((now) => now + 1)
                    }}
                  >
                    Try again
                  </button>
                </div>
              ) : !listReady ? (
                <p className="loading" role="status">
                  Loading the schools.
                </p>
              ) : (
                <>
                  {sheetLayout ? sheetTop : tabs}
                  <div className="panel__scroll">{rate ? rateView : nearView}</div>
                  <PanelFoot notes={notes} onData={() => openInfo('data')} onDownload={rate ? null : download} />
                </>
              )}
            </>
          )}
        </div>
      </main>

      {sheetLayout && (
        <FilterSheet
          open={filtering}
          onClose={() => setFiltering(false)}
          orders={menuOrders(order, whole, last, allMajors)}
          order={order}
          onOrder={(next) => change({ order: next })}
          hideName={hideName}
          hide={hide}
          onHide={(next) => change({ hide: next })}
          shown={shown.length}
        />
      )}
      {sheetLayout && (
        <dialog className="change" ref={changeRef} aria-label="Change the search" data-open={openField ?? undefined}>
          <div className="change__top">
            <b>{openField === 'major' ? 'Choose a major' : openField === 'from' ? 'Choose a place' : 'Change the search'}</b>
            <button type="button" className="button button--tap" onClick={() => changeRef.current?.close()}>
              Close
            </button>
          </div>
          {fields}
        </dialog>
      )}
    </div>
  )
}
