import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { loadAreas, loadBase, loadCosts, loadPay, loadUsWork, loadWork, type Base } from './data/load'
import type { Areas, ListCost, Major, Pay, Place, StateWork, UsWork } from './data/types'
import { listCsv, listFileName } from './lib/csv'
import { US48, circle } from './lib/geo'
import { inOrder, menuOrders, orderFor, orderFrom, orderKey, orderName } from './lib/order'
import { areaOf, stateOf, townOf } from './lib/placeSearch'
import { saveText } from './lib/save'
import { lowerFirst } from './lib/words'
import { WHOLE_US, longerDistance, measured, programsOf, rated, shortName, within, type Near } from './lib/programs'
import { useTheme } from './lib/theme'
import { START, hides, isWhole, readState, writeState, type AppState } from './lib/urlState'
import { NARROW_QUERY, SHEET_QUERY, useMediaQuery } from './lib/useMediaQuery'
import { sheetVisible, useSheetDrag } from './lib/useSheetDrag'
import { AWAY, FIGURES, LAST_NOTES, acrossLine, awayLine, countLine, coversLine, noWorkLine, offerLine, rateLine, rateNote, usFigure } from './lib/wording'
import { MapView, type Inset } from './map/MapView'
import { Fields } from './ui/Fields'
import { Finder } from './ui/Finder'
import { InfoLinks, InfoPage, isInfo, type Info } from './ui/InfoPage'
import { PayKey } from './ui/Key'
import { RateChart } from './ui/RateChart'
import { Rich } from './ui/Rich'
import { SchoolList } from './ui/SchoolList'
import { SchoolPage } from './ui/SchoolPage'
import { StateCard } from './ui/StateCard'

/** The panel's width with the gaps on both sides of it. app.css has the same numbers. */
const PANEL = 620 + 2 * 16
/** The height of the key over the map, with the gap above it. */
const KEY = 64
const NOTHING: readonly Near[] = []

export function App() {
  const theme = useTheme()
  const sheetLayout = useMediaQuery(SHEET_QUERY)
  const narrow = useMediaQuery(NARROW_QUERY)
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

  // An address can name a major that does not exist.
  const major: Major | null = base && (base.majors.find((found) => found.id === state.major) ?? base.majors.find((found) => found.id === START.major) ?? null)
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
  const hasWork = base !== null && !whole && stateCode in base.states.states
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
  const hide = hides(state)
  const ready = base !== null && pay !== null && pay.major === majorId
  // The list waits for the state's pay, so its scale does not move when the pay arrives.
  const listReady = ready && (!hasWork || workRead)
  // Tuition and net price of every school are one file, read when the last column first shows one of them.
  // A phone has no column for it and keeps the share who work in state. The address keeps the choice.
  const last = narrow ? START.last : state.last
  const needsCosts = last === 'net' || last === 'tuition_in' || last === 'tuition_out'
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
  const programs = useMemo(() => (ready ? programsOf(pay.rows, base.schools, costs) : null), [ready, pay, base, costs])
  const all = useMemo(() => programs && measured(programs, from), [programs, from])
  const byId = useMemo(() => new Map((all ?? []).map((program) => [program.id, program])), [all])
  const area = useMemo(() => (all ? within(all, whole ? null : miles) : NOTHING), [all, whole, miles])
  const offer = useMemo(() => (all && !whole ? longerDistance(all, miles) : null), [all, whole, miles])

  // The field over the list can narrow it to one state.
  const [focus, setFocus] = useState<string | null>(null)
  const [found, setFound] = useState<string | null>(null)
  const near = useMemo(() => (focus ? area.filter((program) => program.state === focus) : area), [area, focus])
  // The map keeps an order of its own, so its dots stay where they are when the list is sorted.
  const order = orderFor(state.order, whole, last)
  const shown = useMemo(() => (hide ? near.filter((program) => program.year4 !== null) : near), [near, hide])
  const mapped = useMemo(() => (hide ? area.filter((program) => program.year4 !== null) : area), [area, hide])
  const listed = useMemo(() => inOrder(shown, order), [shown, order])
  const colleges = useMemo(() => (all && base ? rated(all, base.states.states) : []), [all, base])

  const filedUnder = useCallback(
    (program: Near): string | null => (major && major.codes.length > 1 && program.year4 !== null ? (major.codes.find(([code]) => code === program.code)?.[1] ?? null) : null),
    [major],
  )

  const [pointed, setPointed] = useState<string | null>(null)
  // A page about the app itself. Its link back returns to what was open before it, and the map stays on that.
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
  const infoLinks = <InfoLinks onGo={openInfo} />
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
  const [height, setHeight] = useState(window.innerHeight)
  useEffect(() => {
    const onResize = () => setHeight(window.innerHeight)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  // Pulled all the way up, the sheet leaves too little of the map to fit anything in.
  const shownSheet = sheetVisible(sheet.detent === 'full' ? 'half' : sheet.detent, height)
  const inset = useMemo((): Inset => (sheetLayout ? { top: 80, left: 0, bottom: shownSheet } : { top: KEY, left: PANEL - 16, bottom: 0 }), [sheetLayout, shownSheet])

  const changeRef = useRef<HTMLDialogElement>(null)
  const [openField, setOpenField] = useState<'major' | 'from' | null>(null)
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

  const fields = base && major && (
    <Fields
      base={base}
      major={major}
      from={from}
      miles={miles}
      onMajor={(id) => setState((now) => ({ ...now, major: id, view: now.view === 'rate' ? 'rate' : 'near' }))}
      onFrom={(place) => {
        setState((now) => ({ ...now, view: now.view === 'rate' ? 'rate' : 'near' }))
        startFrom(place)
      }}
      onMiles={(next) => change({ miles: next })}
      onOpen={setOpenField}
    />
  )

  const name = (
    <div className="name">
      <h1>Gradvane</h1>
      <span>College earnings by major</span>
    </div>
  )
  const views = (
    <div className="seg" role="group" aria-label="View">
      <button type="button" aria-pressed={state.view === 'near'} onClick={() => change({ view: 'near' })}>
        {whole ? 'Whole US' : `Near ${town}`}
      </button>
      <button type="button" aria-pressed={state.view === 'rate'} onClick={() => change({ view: 'rate' })}>
        By admission rate
      </button>
    </div>
  )

  const nearView = major && base && (
    <>
      {coversLine(major, near) && (
        <p className="covers">
          <Rich text={coversLine(major, near)!} />
        </p>
      )}
      {sheetLayout && !from && (
        <div className="card offer">
          <span>Add a town to see only the schools near it.</span>
          <button type="button" className="button" onClick={() => changeRef.current?.showModal()}>
            Add a town
          </button>
        </div>
      )}
      {offer && (
        <div className="card offer">
          <span>{offerLine(offer)}</span>
          <button type="button" className="button" onClick={() => change({ miles: offer.miles })}>
            Go to {offer.miles} miles
          </button>
        </div>
      )}
      {work && beside && from && (
        <StateCard major={major} work={work} us={usFigure(major, work, beside.us)} state={base.states.states[stateCode]} area={areaOf(from, beside.areas)} open={details} onOpen={setDetails} />
      )}
      {!work && !whole && from && <p className="covers no-work">{noWorkLine(major, stateName, hasWork)}</p>}
      {whole && !focus && major.across && (
        <p className="say say--across">
          <Rich text={acrossLine(major.across)} />
        </p>
      )}
      {sheetLayout && <PayKey near={mapped} note={away} />}
      {area.length > 0 && (
        <div className="tools">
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
              const inList = program && area.includes(program) && (!hide || program.year4 !== null)
              if (inList) change({ school: id })
              else openPage(id)
            }}
            onClear={() => {
              setFocus(null)
              setFound(null)
            }}
          />
          <label>
            <input type="checkbox" checked={hide} onChange={(event) => change({ hide: event.target.checked })} />
            Hide schools without pay
          </label>
          {narrow && (
            <label>
              Sort by
              <select value={orderKey(order)} onChange={(event) => change({ order: orderFrom(event.target.value) ?? order })}>
                {menuOrders(order, whole, last).map((choice) => (
                  <option key={orderKey(choice)} value={orderKey(choice)}>
                    {orderName(choice)}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
      {near.length > 0 && shown.length === 0 && <p className="say">No school here shows pay, so there is nothing left to list.</p>}
      {focus && near.length === 0 && (
        <p className="say">
          No school in {focusName} has data for it
          {whole ? '' : ` within ${miles} miles`}.
        </p>
      )}
      {shown.length > 0 && (
        <SchoolList
          near={listed}
          order={order}
          onOrder={(next) => change({ order: next })}
          last={last}
          // An order by the figure that leaves the column goes with it.
          onLast={(next) => setState((now) => ({ ...now, last: next, order: orderFor(now.order, whole, next) }))}
          us={major.us.year4}
          work={work}
          state={stateCode}
          whole={whole}
          narrow={narrow}
          selected={state.school}
          pointed={pointed}
          onSelect={select}
          onPoint={setPointed}
          onPage={openPage}
        />
      )}
      <p className="foot foot--last">
        {FIGURES}
        {work && ` ${stateCode} is from a Census Bureau sample.`}
        {LAST_NOTES[last] && ` ${LAST_NOTES[last]}`}{' '}
        {listed.length > 0 && (
          <>
            <button type="button" className="linkish" onClick={() => saveText(listFileName(major, [focusName, where].filter(Boolean).join(' ')), listCsv(listed, major, last))}>
              Download this list (CSV)
            </button>
            {' · '}
          </>
        )}
        {infoLinks}
      </p>
    </>
  )

  const rateView = major && (
    <>
      <p className="say">
        <Rich text={rateLine(colleges.length, major.admission.groups)} />
      </p>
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
        <p className="card cause">
          This does not show that the college is the reason. Selective colleges enroll students with higher test scores and often more family money, and pay also depends on where graduates live.
        </p>
      )}
      <p className="foot foot--last">
        {colleges.length > 0 && `${rateNote(major)} `}
        {infoLinks}
      </p>
    </>
  )

  return (
    <div className="stage">
      <MapView
        theme={theme}
        place={page ? null : from}
        ring={ring}
        area={area48}
        near={page ? pageSchool : mapped}
        focus={page ? null : focus}
        selected={page ? null : state.school}
        pointed={page ? null : pointed}
        filedUnder={filedUnder}
        inset={inset}
        onSelect={page ? () => {} : select}
        onPoint={setPointed}
        onStart={(place) => {
          setState((now) => ({
            ...now,
            view: now.view === 'rate' ? 'rate' : 'near',
          }))
          startFrom(place)
        }}
        tip={!sheetLayout}
      />
      {!sheetLayout && <PayKey near={page ? pageSchool : mapped} note={away} over />}

      {sheetLayout && (
        <header className="summary">
          <span>
            <b>{page ? shortName(page.name) : (major?.name ?? 'Gradvane')}</b>
            <span>{page ? 'All majors' : where}</span>
          </span>
          <button type="button" className="button button--tap" disabled={!fields} onClick={() => changeRef.current?.showModal()}>
            Change
          </button>
        </header>
      )}

      <main className="panel" data-detent={sheet.detent} style={sheet.style}>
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
          {info ? (
            <>
              {name}
              <InfoPage
                page={info}
                back={page ? shortName(page.name) : major ? lowerFirst(major.name) : 'the list'}
                onBack={() => change({ view: page ? 'school' : viewed })}
                onGo={openInfo}
              />
            </>
          ) : page && base && major ? (
            <SchoolPage
              base={base}
              school={page}
              major={major}
              narrow={narrow}
              links={infoLinks}
              onBack={() => change({ view: 'near' })}
              onMajor={(id) => {
                setFocus(null)
                change({ major: id, view: 'near' })
              }}
            />
          ) : (
            <>
              {name}
              {!sheetLayout && fields}
              {failed && !(listReady && major) ? (
                <div className="card offer" role="alert">
                  <span>The data did not load. Check the connection.</span>
                  <button
                    type="button"
                    className="button"
                    onClick={() => {
                      setFailed(false)
                      setAttempt((now) => now + 1)
                    }}
                  >
                    Try again
                  </button>
                </div>
              ) : !listReady || !major ? (
                <p className="loading" role="status">
                  Loading the schools.
                </p>
              ) : (
                <>
                  <div className="bar">
                    <p data-testid="count" role="status">
                      {state.view === 'near' ? (
                        <Rich text={countLine(near, [focus && `in ${focusName}`, sheetLayout && !whole && `within ${miles} miles`].filter(Boolean).join(' '))} />
                      ) : (
                        <>
                          <b>{major.name}</b>, all US colleges
                        </>
                      )}
                    </p>
                    {views}
                  </div>
                  {state.view === 'rate' ? rateView : nearView}
                </>
              )}
            </>
          )}
        </div>
      </main>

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
