import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { loadBase, loadPay, type Base } from './data/load'
import type { Major, Pay } from './data/types'
import { inOrder, menuOrders, orderFrom, orderKey, orderName } from './lib/order'
import { stateOf, townOf } from './lib/placeSearch'
import { longerDistance, measured, programsOf, rated, within, type Near } from './lib/programs'
import { useTheme } from './lib/theme'
import { START, readState, writeState, type AppState } from './lib/urlState'
import { NARROW_QUERY, SHEET_QUERY, useMediaQuery } from './lib/useMediaQuery'
import { sheetVisible, useSheetDrag } from './lib/useSheetDrag'
import { countLine, coversLine, offerLine, rateLine, rateNote } from './lib/wording'
import { MapView, type Inset } from './map/MapView'
import { Fields } from './ui/Fields'
import { PayKey } from './ui/Key'
import { RateChart } from './ui/RateChart'
import { Rich } from './ui/Rich'
import { SchoolList } from './ui/SchoolList'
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
  const ready = base !== null && pay !== null && pay.major === majorId
  const programs = useMemo(() => (ready ? programsOf(pay.rows, base.schools) : null), [ready, pay, base])
  const all = useMemo(() => programs && measured(programs, from), [programs, from])
  const near = useMemo(() => (all ? within(all, miles) : NOTHING), [all, miles])
  const offer = useMemo(() => all && longerDistance(all, miles), [all, miles])
  // The map keeps an order of its own, so its dots stay where they are when the list is sorted.
  const { order, hide } = state
  const shown = useMemo(() => (hide ? near.filter((program) => program.year4 !== null) : near), [near, hide])
  const listed = useMemo(() => inOrder(shown, order), [shown, order])
  const colleges = useMemo(() => (all && base ? rated(all, base.states.states) : []), [all, base])

  const filedUnder = useCallback(
    (program: Near): string | null => (major && major.codes.length > 1 && program.year4 !== null ? (major.codes.find(([code]) => code === program.code)?.[1] ?? null) : null),
    [major],
  )

  const [pointed, setPointed] = useState<string | null>(null)
  const select = useCallback((id: string) => setState((now) => ({ ...now, school: now.school === id ? null : id })), [])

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

  const town = townOf(from)
  const stateCode = stateOf(from)
  const work = major?.work[stateCode] ?? null

  const fields = base && major && (
    <Fields
      base={base}
      major={major}
      from={from}
      miles={miles}
      onMajor={(id) => change({ major: id })}
      onFrom={(place) => change({ from: place })}
      onMiles={(next) => change({ miles: next })}
      onOpen={setOpenField}
    />
  )

  const views = (
    <div className="seg" role="group" aria-label="View">
      <button type="button" aria-pressed={state.view === 'near'} onClick={() => change({ view: 'near' })}>
        Near {town}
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
      {offer && (
        <div className="card offer">
          <span>{offerLine(offer)}</span>
          <button type="button" className="button" onClick={() => change({ miles: offer.miles })}>
            Go to {offer.miles} miles
          </button>
        </div>
      )}
      {work && <StateCard major={major} work={work} state={base.states.states[stateCode]} />}
      {sheetLayout && <PayKey near={shown} />}
      {near.length > 0 && (
        <div className="tools">
          <label>
            <input type="checkbox" checked={hide} onChange={(event) => change({ hide: event.target.checked })} />
            Hide schools without pay
          </label>
          {narrow && (
            <label>
              Sort by
              <select value={orderKey(order)} onChange={(event) => change({ order: orderFrom(event.target.value) ?? order })}>
                {menuOrders(order).map((choice) => (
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
      {shown.length > 0 && (
        <SchoolList
          near={listed}
          order={order}
          onOrder={(next) => change({ order: next })}
          us={major.us.year4}
          work={work}
          state={stateCode}
          narrow={narrow}
          selected={state.school}
          pointed={pointed}
          onSelect={select}
          onPoint={setPointed}
        />
      )}
      <p className="foot foot--last">
        Medians for graduates with a bachelor’s degree who had federal aid, in 2024 dollars. They may work anywhere now. 1 and 4 years out are different classes, so the gap is not a raise.
        {work && ` ${stateCode} is from a Census Bureau sample.`}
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
          miles={miles}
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
      {colleges.length > 0 && <p className="foot foot--last">{rateNote(major)}</p>}
    </>
  )

  return (
    <div className="stage">
      <MapView
        theme={theme}
        place={from}
        miles={miles}
        near={shown}
        selected={state.school}
        pointed={pointed}
        filedUnder={filedUnder}
        inset={inset}
        onSelect={select}
        onPoint={setPointed}
        onStart={(place) => change({ from: place })}
      />
      {!sheetLayout && <PayKey near={shown} over />}

      {sheetLayout && (
        <header className="summary">
          <span>
            <b>{major?.name ?? 'Gradvane'}</b>
            <span>
              {miles} miles from {from.label}
            </span>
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
          <div className="name">
            <h1>Gradvane</h1>
            <span>College earnings by major</span>
          </div>
          {!sheetLayout && fields}
          {failed && !(ready && major) ? (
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
          ) : !ready || !major ? (
            <p className="loading" role="status">
              Loading the schools.
            </p>
          ) : (
            <>
              <div className="bar">
                <p data-testid="count" role="status">
                  {state.view === 'near' ? (
                    <Rich text={countLine(near, miles, sheetLayout)} />
                  ) : (
                    <>
                      <b>{major.name}</b>, all US colleges
                    </>
                  )}
                </p>
                {views}
              </div>
              {state.view === 'near' ? nearView : rateView}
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
