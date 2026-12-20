import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'

import { loadAreas, loadBase, loadCosts, loadPay, loadUsWork, loadWork, type Base } from './data/load'
import type { Areas, ListCost, Major, Pay, Place, StateWork, UsWork } from './data/types'
import { earningsYear, pairsOf } from './lib/costPlot'
import { allCsv, listCsv, listFileName } from './lib/csv'
import { COSTS, LABELS, RATES, costsForIncome, type Limits, type Metric } from './lib/explore'
import { inList, onMap, type Filters } from './lib/filters'
import { US48, circle } from './lib/geo'
import { inOrder, lastFor, menuOrders, orderFor, type Last } from './lib/order'
import { RANGES, dollars, shortMoney } from './lib/pay'
import { areaOf, stateOf, townOf } from './lib/placeSearch'
import { saveText } from './lib/save'
import { ALL_MAJORS, WHOLE_US, everySchool, hasFigure, hasPay, longerDistance, measured, programsOf, rated, shortName, within, type Near } from './lib/programs'
import { useTheme } from './lib/theme'
import { MAX_COMPARE, START, hides, isWhole } from './lib/urlState'
import { CHART_QUERY, NARROW_QUERY, SHEET_QUERY, useMediaQuery } from './lib/useMediaQuery'
import { useNavigation, usePanelPosition } from './lib/useNavigation'
import { sheetVisible, useSheetDrag } from './lib/useSheetDrag'
import { useSize } from './lib/useSize'
import { valueOf } from './lib/spread'
import { AWAY, CAUSE, CAUSE_WHY, INCOMES, SCORECARD, acrossLine, allCountStats, allSheetStats, awayLine, countStats, sheetStats, coversLine, figureNotes, noWorkLine, offerLine, rateNote, rateSummary, spreadTitle, usFigure } from './lib/wording'
import { MapView, type Inset } from './map/MapView'
import { ActiveFilters, type ActiveFilter } from './ui/ActiveFilters'
import { BudgetDialog } from './ui/Budget'
import { Favorites, useFavorites } from './ui/Favorites'
import { Comparison } from './ui/Comparison'
import { CostPlot } from './ui/CostPlot'
import { ALL_NAME, Fields } from './ui/Fields'
import { EmptyResults, OutsideList } from './ui/FilterHelp'
import { FilterSheet } from './ui/FilterSheet'
import { Finder } from './ui/Finder'
import { Icon } from './ui/Icon'
import { InfoPage, isInfo, type Info } from './ui/InfoPage'
import { CountKey, MetricKey, PayKey } from './ui/Key'
import { PanelDivider } from './ui/PanelDivider'
import { PanelFoot } from './ui/PanelFoot'
import { PageMenu, PanelHead } from './ui/PanelHead'
import { RateChart } from './ui/RateChart'
import { SpreadChart } from './ui/SpreadChart'
import { Rich } from './ui/Rich'
import { SchoolList } from './ui/SchoolList'
import { SchoolMarks } from './ui/SchoolMarks'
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

  const panelRef = useRef<HTMLElement>(null)
  const { state, setState, change, visit, back, parent, restoreRef } = useNavigation(panelRef)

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
  const filtersRef = useRef<HTMLButtonElement>(null)
  const hide = hides(state)
  const favorites = useFavorites()
  const [showSaved, setShowSaved] = useState(false)
  const savedSchools = favorites.ids.flatMap((id) => base?.schools.get(id) ?? [])
  const favoriteTools = { saved: savedSchools.length, onFavorites: () => setShowSaved(true) }
  const info = isInfo(state.view) ? state.view : null
  const viewed = info ? parent ?? 'near' : state.view
  const plot = state.view === 'cost' && !allMajors
  const { setDetent } = sheet
  useEffect(() => {
    if (plot && sheetLayout) setDetent('full')
  }, [plot, sheetLayout, setDetent])
  const results = viewed === 'near' || viewed === 'cost' || (viewed === 'rate' && allMajors)
  const metric = results ? state.metric : 'pay'
  const choice = { metric, all: allMajors, onMetric: (next: Metric) => change({ metric: next }) }
  const limits = state.limits
  const activeCosts = COSTS.filter((key) => limits[key] !== undefined)
  const limitCount = Object.keys(limits).length
  const constrained = results && limitCount > 0
  const limited = results && activeCosts.length > 0
  // Keep family income out of AppState, browser history, shared links and favorites.
  const [income, setIncome] = useState<number | null>(null)
  // Tuition, net price and school-wide debt are read together on first use.
  const last = lastFor(state.last, allMajors)
  const changeLast = (next: Last) => setState((now) => ({ ...now, last: next, order: orderFor(now.order, whole, next, allMajors) }))
  const [costFailed, setCostFailed] = useState(false)
  const [costAttempt, setCostAttempt] = useState(0)
  const needsCosts = limited || income !== null || (metric !== 'pay' && metric !== 'admits') || (plot ? state.costAxis !== 'debt' : last !== 'in_state' && last !== 'debt')
  const [sourceCosts, setCosts] = useState<Map<string, ListCost> | null>(null)
  const costs = useMemo(() => costsForIncome(sourceCosts, income), [sourceCosts, income])
  useEffect(() => {
    if (!needsCosts || costs) return
    let gone = false
    setCostFailed(false)
    loadCosts().then(
      (loaded) => !gone && setCosts(loaded),
      () => !gone && setCostFailed(true),
    )
    return () => {
      gone = true
    }
  }, [needsCosts, costs, costAttempt])
  const programs = useMemo(
    () => (!base ? null : allMajors ? everySchool(base.schools, costs) : pay && pay.major === majorId ? programsOf(pay.rows, base.schools, costs) : null),
    [base, allMajors, pay, majorId, costs],
  )
  // The list waits for the state's pay, so its scale does not move when the pay arrives.
  const listReady = programs !== null && (major !== null || allMajors) && (!hasWork || workRead)
  const waitingForCosts = needsCosts && !costs
  const origin = whole ? null : from
  const all = useMemo(() => programs && measured(programs, origin), [programs, origin])
  const byId = useMemo(() => new Map((all ?? []).map((program) => [program.id, program])), [all])
  const area = useMemo(() => (all ? within(all, whole ? null : miles) : NOTHING), [all, whole, miles])
  const budget = {
    limits,
    income,
    onIncome: (value: number | null) => {
      setIncome(value)
      if (value !== null && !plot && last !== 'net') changeLast('net')
    },
    onLimits: (next: Limits) => change({ limits: next, school: null }),
    status: limited && waitingForCosts ? (costFailed ? 'Costs unavailable. Close to retry.' : 'Loading school costs…') : null,
  }
  const band = allMajors || viewed === 'rate' ? null : state.band
  const bandName = RANGES.find((range) => range.step === band)?.name
  const filterPay = (next: number | null) => change({ band: next === band ? null : next, school: null })
  const focus = state.focus && base && (state.focus in base.states.states || state.focus in AWAY) ? state.focus : null
  const offer = useMemo(() => {
    if (!all || whole || allMajors || band || constrained) return null
    return longerDistance(focus ? all.filter((program) => program.state === focus) : all, miles)
  }, [all, whole, allMajors, focus, miles, band, constrained])

  const compared = useMemo(() => state.compare.flatMap((id) => base?.schools.get(id) ?? []), [state.compare, base])
  const toggleCompare = useCallback((id: string) => {
    const ids = compared.map((school) => school.id)
    const next = ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id].slice(0, MAX_COMPARE)
    change({ compare: next, comparing: next.length > 0 && state.comparing })
  }, [change, compared, state.comparing])

  const [found, setFound] = useState<string | null>(null)
  const [review, setReview] = useState<string | null>(null)
  const reviewing = review && byId.get(review)
  const applied = useMemo((): Filters => ({
    focus, band, hide, all: allMajors, limits: constrained ? limits : {}, miles: whole ? null : miles,
  }), [focus, band, hide, allMajors, constrained, limits, whole, miles])
  const near = useMemo(() => (focus ? area.filter((program) => program.state === focus) : area), [area, focus])
  // The map keeps an order of its own, so its dots stay where they are when the list is sorted.
  const order = useMemo(() => orderFor(state.order, whole, last, allMajors), [state.order, whole, last, allMajors])
  const mapped = useMemo(() => limited && !costs ? NOTHING : area.filter((program) => onMap(program, applied)), [area, applied, limited, costs])
  const shown = useMemo(() => (focus ? mapped.filter((program) => program.state === focus) : mapped), [mapped, focus])
  const listed = useMemo(() => inOrder(shown, order), [shown, order])
  const year = earningsYear(major, state.costYear)
  const pairs = useMemo(() => plot ? pairsOf(shown, state.costAxis, year) : [], [plot, shown, state.costAxis, year])
  const colleges = useMemo(() => (all && base ? rated(all, base.states.states) : []), [all, base])

  // The chart over the list: the schools its bars count, and the ones in the list as dots.
  // For the admission rate they are the schools the admission view counts. With every school listed there are bars only.
  const counted = useMemo(
    () => (state.spread === 'admits' ? colleges : (all ?? NOTHING).filter((program) => valueOf(program, state.spread) !== null)),
    [state.spread, colleges, all],
  )
  const dotted = useMemo(() => {
    if (whole && !focus && !band && !constrained) return null
    const ids = new Set(counted.map((program) => program.id))
    return shown.filter((program) => ids.has(program.id))
  }, [whole, focus, band, constrained, counted, shown])

  const filedUnder = useCallback(
    (program: Near): string | null => (major && major.codes.length > 1 && hasPay(program) ? (major.codes.find(([code]) => code === program.code)?.[1] ?? null) : null),
    [major],
  )

  const [pointed, setPointed] = useState<string | null>(null)
  // A page about the app itself. Its link back returns to what was open before it, and the map stays on that.
  // The chart by admission rate needs one pay figure for each college, so all majors have the list only.
  const rate = state.view === 'rate' && !allMajors
  usePanelPosition(panelRef, state.view, Boolean(info || state.view === 'school' || listReady), restoreRef)
  const openInfo = (to: Info) => visit(to)
  const select = useCallback((id: string) => setState((now) => ({ ...now, school: now.school === id ? null : id })), [setState])
  const openPage = useCallback((id: string) => visit('school', id), [visit])
  /** A new place, or none: a place from the whole US starts at 100 miles. */
  const startFrom = useCallback(
    (place: Place | null) =>
      setState((now) => ({
        ...now,
        from: place,
        miles: place && now.miles === WHOLE_US ? START.miles : now.miles,
      })),
    [setState],
  )

  // ---- what the map must keep clear of ------------------------------------------ //
  // On a wide screen the panel can be put away, so the map has the whole window. Not kept: it is back on the next visit.
  const stageRef = useRef<HTMLDivElement>(null)
  const [customWidth, setCustomWidth] = useState<number | null>(null)
  const [folded, setFolded] = useState(false)
  // The panel's width comes from the window's (app.css), so it is measured rather than known here.
  const panelWidth = useSize(panelRef).width + 1 // include the panel border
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
  const [menuSlot, setMenuSlot] = useState<HTMLSpanElement | null>(null)
  const editSearch = (field: 'major' | 'from') => {
    const dialog = changeRef.current
    dialog?.showModal()
    dialog?.querySelectorAll<HTMLInputElement>('.picker input')[field === 'major' ? 0 : 1]?.focus()
  }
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
  const away = whole && !page && !focus ? awayLine(mapped) : null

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
  const mapArea = useMemo(() => {
    if (page) return circle(page, 100, 24)
    if (ring) return ring
    if (!focus || !shown.length) return US48
    // Allow a little space even when a state has a single school.
    return shown.flatMap((school) => circle(school, 15, 4))
  }, [page, ring, focus, shown])

  const fields = base && (major || allMajors) && (
    <Fields
      base={base}
      major={major}
      from={from}
      miles={miles}
      // Keep the same chart for a different major. All majors only has the list.
      onMajor={(id) => setState((now) => ({
        ...now,
        major: id,
        costYear: now.major === id ? now.costYear : 'auto',
        band: now.major === id ? now.band : null,
        view: (now.view === 'rate' || now.view === 'cost') && id !== ALL_MAJORS && now.major !== ALL_MAJORS ? now.view : 'near',
      }))}
      onFrom={(place) => {
        setPicking(false)
        setState((now) => ({ ...now, view: now.view === 'rate' || now.view === 'cost' ? now.view : 'near' }))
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

  const head = <PanelHead {...favoriteTools} theme={themeChoice} onTheme={chooseTheme} onInfo={openInfo} tools={!sheetLayout} onHide={() => setFolded(true)} hideRef={foldRef} />
  const tabs = !allMajors && (
    <div className="tabs" role="group" aria-label="View">
      <button type="button" className="tab" aria-pressed={state.view === 'near'} onClick={() => change({ view: 'near' })}>
        {whole ? 'Whole US' : `Near ${town}`}
      </button>
      <button type="button" className="tab" aria-pressed={plot} onClick={() => change({ view: 'cost' })}>
        Cost vs earnings
      </button>
      <button type="button" className="tab" aria-pressed={state.view === 'rate'} onClick={() => change({ view: 'rate' })}>
        By admission rate
      </button>
    </div>
  )

  // What the dots mean: over the map, or in the sheet on a phone.
  const keyOf = (schools: readonly Near[], over = false) =>
    metric !== 'pay' ? (
      <MetricKey choice={choice} near={schools} note={away} over={over} income={income} />
    ) : !allMajors ? (
      <PayKey choice={page || rate || info ? undefined : choice} near={schools} note={page ? null : away} over={over} band={page ? null : band} onBand={page || rate || info ? undefined : filterPay} />
    ) : page ? null : (
      <CountKey choice={info ? undefined : choice} near={schools} title={whole ? 'Schools in the whole US' : `Schools within ${miles} miles of ${town}`} note={away} over={over} />
    )
  // What the button back from a page names: the list it returns to.
  const listName = `${major?.name ?? ALL_NAME}${whole ? ', whole US' : ` near ${town}`}`
  const download = (plot ? pairs.length : listed.length) > 0 && !waitingForCosts ? () => {
    const whereListed = [focusName, where, bandName, plot && 'cost vs earnings'].filter(Boolean).join(' ')
    const csv = !major ? allCsv(listed, last, income) : plot
      ? listCsv(pairs.map(({ school }) => school), major, state.costAxis, state.costAxis === 'net' ? income : null)
      : listCsv(listed, major, last, income)
    saveText(listFileName(major ?? { name: ALL_NAME }, whereListed), csv)
  } : null
  // The admission view says it on the chart, so a notes' first points are of its own.
  const notes = rate && major ? [rateNote(major), `Source: ${SCORECARD}. More on the Data page.`] : figureNotes({ all: allMajors, state: work && !plot ? stateName : null, last: plot ? state.costAxis : last })
  if (plot) notes.unshift('Each dot represents a school with both figures. The CSV includes these schools. Earnings are for this major. Costs are schoolwide unless labeled for this major.')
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
  const menu = (onDownload: (() => void) | null) => (
    <PageMenu {...favoriteTools} theme={themeChoice} onTheme={chooseTheme} onInfo={openInfo} onDownload={onDownload} />
  )
  const focusState = (code: string) => {
    setSearching(false)
    if (sheetLayout && sheet.detent === 'peek') sheet.setDetent('half')
    change({ focus: code, school: null })
    setFound(null)
  }
  const showSchool = (id: string, changes: Partial<typeof state> = {}) => {
    setReview(null)
    setSearching(false)
    setFound(id)
    if (sheetLayout && sheet.detent === 'peek') sheet.setDetent('half')
    change({ ...changes, school: id })
  }
  const finder = base && (
    <Finder
      base={base}
      major={major}
      programs={byId}
      income={income}
      filters={applied}
      mapped={mapped}
      focusName={focusName}
      costStatus={budget.status}
      autoFocus={sheetLayout && searching}
      value={focusName ?? (found && found === state.school ? shortName(base.schools.get(found)?.name ?? '') : '')}
      onState={focusState}
      onSchool={(id) => {
        const program = byId.get(id)
        if (!program) {
          setSearching(false)
          openPage(id)
        } else if (budget.status || !inList(program, applied)) setReview(id)
        else showSchool(id)
      }}
      onClear={() => {
        setSearching(false)
        change(focus ? { focus: null } : { school: null })
        setFound(null)
      }}
    />
  )
  const hideName = allMajors ? 'Hide schools with nothing to compare' : 'Hide schools without pay'

  // The major and search radius define the pool. These controls narrow that pool.
  const filters: ActiveFilter[] = []
  if (bandName) filters.push({
    key: 'pay', label: `Pay 4 years out · ${bandName}`, action: 'Clear pay range', clear: () => filterPay(null),
  })
  if (focusName) filters.push({
    key: 'state', label: focusName, action: `Clear state filter for ${focusName}`,
    clear: () => {
      setSearching(false)
      change({ focus: null })
    },
  })
  if (income !== null) filters.push({
    key: 'income', label: `Income · ${INCOMES[income]}`, action: 'Use all incomes', clear: () => setIncome(null),
  })
  if (limits.sector) filters.push({
    key: 'sector', label: limits.sector === 'public' ? 'Public schools' : 'Private schools', action: 'Clear school type',
    clear: () => {
      const next = { ...limits }
      delete next.sector
      budget.onLimits(next)
    },
  })
  for (const key of RATES) {
    if (limits[key] === undefined) continue
    filters.push({
      key, label: `${key === 'grad_min' ? 'Graduation' : 'Admission'} ${key === 'admit_max' ? '≤' : '≥'} ${limits[key]}%`,
      action: `Clear ${LABELS[key].toLowerCase()}`,
      clear: () => {
        const next = { ...limits }
        delete next[key]
        budget.onLimits(next)
      },
    })
  }
  for (const key of activeCosts) {
    filters.push({
      key, label: `${LABELS[key]} ≤ ${dollars(limits[key]!)}`,
      action: activeCosts.length === 1 ? 'Clear cost limits' : `Clear ${LABELS[key].toLowerCase()} limit`,
      clear: () => {
        const next = { ...limits }
        delete next[key]
        budget.onLimits(next)
      },
    })
  }
  if (hide) filters.push({
    key: 'hide', label: allMajors ? 'Comparable majors only' : 'Reported pay only',
    action: allMajors ? 'Include schools with nothing to compare' : 'Include schools without pay',
    clear: () => change({ hide: false }),
  })
  const filtered = !rate && filters.length > 0
  const peek = sheetLayout && sheet.detent === 'peek'
  const shortlist = !rate && compared.length > 0 && (
    <div className="shortlist">
      <span>{compared.map((one) => shortName(one.name)).join(' · ')}</span>
      <button type="button" className="btn btn--primary" onClick={() => change({ comparing: true })}>
        Compare ({compared.length})
      </button>
      <button type="button" className="btn btn--icon btn--quiet" aria-label="Clear comparison" title="Clear comparison" onClick={() => change({ compare: [], comparing: false })}>
        <Icon name="x" />
      </button>
    </div>
  )
  // Start at the newly expanded results, even when clearing a filter far down the list.
  const resetResults = () => {
    const panel = panelRef.current
    // The chip or reset button that had focus can disappear.
    filtersRef.current?.focus({ preventScroll: true })
    panel?.querySelector('.rows')?.scrollTo(0, 0)
    panel?.querySelector('.panel__scroll')?.scrollTo(0, 0)
    if (sheetLayout) panel?.querySelector('.panel__body')?.scrollTo(0, 0)
  }
  const filterBar = filtered && (
    <ActiveFilters
      filters={filters}
      sheet={sheetLayout}
      total={near.length}
      scope={focusName}
      reporting={near.filter((row) => hasFigure(row, allMajors)).length}
      all={allMajors}
      shown={limited && waitingForCosts ? (costFailed ? 'Costs unavailable' : 'Loading costs…') : shown.length}
      onRaise={peek ? () => sheet.setDetent('half') : undefined}
      onRemove={resetResults}
      onClear={() => {
        resetResults()
        setSearching(false)
        setIncome(null)
        change({ band: null, focus: null, limits: {}, hide: hide ? false : state.hide })
      }}
    />
  )

  const searchTools = !sheetLayout && !rate && (
    <div className="tools">
      <button
        type="button"
        ref={filtersRef}
        className={filtered ? 'btn btn--primary' : 'btn'}
        aria-haspopup="dialog"
        aria-description={filtered ? `${filters.length} active ${filters.length === 1 ? 'filter' : 'filters'}` : undefined}
        onClick={() => setFiltering(true)}
      >
        <Icon name="filter" size={14} />Filters
        {/* A longer set of choices can extend past the two visible lines. */}
        {filters.length > 2 && <span aria-hidden="true">({filters.length})</span>}
      </button>
      {finder}
      <label>
        <input type="checkbox" checked={hide} onChange={(event) => change({ hide: event.target.checked })} />
        {hideName}
      </label>
    </div>
  )
  const resultActions = (searchTools || filterBar || (!peek && shortlist)) && (
    <div className="result-actions">
      {searchTools}
      {filterBar}
      {!peek && shortlist}
    </div>
  )

  // On a phone the sheet starts with the counts and pay in the state, then the views and the buttons over the list.
  const usPay = major && work && beside ? usFigure(major, work, beside.us) : null
  const findOpen = searching || (!plot && (found !== null && found === state.school))
  const scopeInBar = !rate && focus !== null
  const sheetTop = (major || allMajors) && (
    <>
      {!plot && !(peek && filtered) && (!scopeInBar || stateCard) && (
        <div className="sumline">
          {!scopeInBar && <Stats stats={allMajors ? allSheetStats(near) : sheetStats(near)} className="stats--sheet" testId={rate ? undefined : 'count'} />}
          {stateCard && work && (
            <button type="button" className="chip chip--button" aria-expanded={chipOpen} onClick={() => setChipOpen(!chipOpen)}>
              {stateCode} {shortMoney(work.median)}
              {/* "All states", as on the line it opens: "US" would read as the figure of all US graduates. */}
              {usPay && ` · all states ${shortMoney(usPay.median)}`}
            </button>
          )}
        </div>
      )}
      {peek && keyOf(shown)}
      {!plot && chipOpen && stateCard}
      <div className="sheetbar">
        {!allMajors && (
          <div className="seg seg--tabs" role="group" aria-label="View">
            <button type="button" aria-pressed={state.view === 'near'} onClick={() => change({ view: 'near' })}>
              {whole ? 'Whole US' : 'Nearby'}
            </button>
            <button type="button" aria-pressed={plot} aria-label="Cost vs earnings" onClick={() => {
              setSearching(false)
              change({ view: 'cost' })
              setDetent('full')
            }}>Cost vs pay</button>
            <button type="button" aria-pressed={state.view === 'rate'} onClick={() => change({ view: 'rate' })}>
              Admissions
            </button>
          </div>
        )}
        <span className="sheetbar__space" />
        {!rate && (
          <>
            <button type="button" className={findOpen ? 'btn btn--icon is-open' : 'btn btn--icon'} aria-label="Find a school or a state" title="Find a school or a state" aria-expanded={findOpen} onClick={() => {
              if (findOpen && !searching) panelRef.current?.querySelector<HTMLInputElement>('.finder input')?.focus()
              else setSearching(!searching)
            }}>
              <Icon name="search" />
            </button>
            <button type="button" className="btn sheetbar__filter" aria-label={plot ? 'Filter schools' : 'Sort and filter'} onClick={() => setFiltering(true)}>
              <Icon name="filter" />
              <span>Filter</span>
            </button>
          </>
        )}
      </div>
    </>
  )

  const nearView = base && (major || allMajors) && (
    <>
      {sheetLayout && findOpen && <div className="tools">{finder}</div>}
      {!plot && !sheetLayout && <Stats stats={allMajors ? allCountStats(near) : countStats(near)} testId="count" />}
      {all && !budget.status && shown.length === 0 && (
        <EmptyResults schools={all} filters={applied} focusName={focusName} onApply={(changes) => {
          resetResults()
          setFound(null)
          setSearching(false)
          change({ ...changes, school: null })
        }} />
      )}
      {!plot && major && coversLine(major, near) && (
        <p className="covers">
          <Rich text={coversLine(major, near)!} /> Each school uses the US median for its own federal field. There’s no single US median for this search.
        </p>
      )}
      {!plot && offer && shown.length > 0 && (
        <div className="card offer">
          <span>{offerLine(offer)}</span>
          <button type="button" className="btn" onClick={() => change({ miles: offer.miles })}>
            Go to {offer.miles} miles
          </button>
        </div>
      )}
      {!plot && !sheetLayout && stateCard}
      {!plot && major && !work && !whole && from && <p className="covers no-work">{noWorkLine(major, stateName, hasWork, stateCode)}</p>}
      {!plot && major?.across && whole && !focus && !band && !constrained && (
        <p className="say say--across">
          <Rich text={acrossLine(major)} />
        </p>
      )}
      {!plot && shown.length > 0 && major?.across && chartRoom && all && (
        <SpreadChart
          measure={state.spread}
          onMeasure={(next) => change({ spread: next })}
          all={all}
          counted={counted}
          listed={dotted}
          us={state.spread === 'admits' ? null : major.us[state.spread]}
          title={spreadTitle(counted.length)}
          dotsName={focus || band || constrained ? 'In the list' : `Near ${town}`}
          shown={pointed ?? state.school}
          onSelect={select}
          onPoint={setPointed}
        />
      )}
      {waitingForCosts && (costFailed ? (
        <div className="card offer" role="alert">
          <span>Costs did not load. CSV download is paused.</span>
          <button type="button" className="btn" onClick={() => setCostAttempt((now) => now + 1)}>Try again</button>
        </div>
      ) : <p className="loading" role="status">Loading school costs…</p>)}
      {plot && major && !waitingForCosts && shown.length > 0 && (
        <CostPlot
          schools={shown}
          pairs={pairs}
          axis={state.costAxis}
          major={major}
          income={income}
          onIncome={setIncome}
          year={year}
          us={major.us[year]}
          selected={state.school}
          pointed={pointed}
          favorites={favorites.ids}
          compare={state.compare}
          onAxis={(costAxis) => change({ costAxis })}
          onYear={(costYear) => change({ costYear })}
          onSelect={select}
          onPoint={setPointed}
          onFavorite={favorites.toggle}
          onCompare={toggleCompare}
          onPage={openPage}
        />
      )}
      {!plot && shown.length > 0 && (
        <SchoolList
          near={listed}
          major={major}
          incomePrice={income !== null && last !== 'net'}
          favorites={favorites.ids}
          onFavorite={favorites.toggle}
          compare={state.compare}
          onCompare={toggleCompare}
          all={allMajors}
          order={order}
          onOrder={(next) => change({ order: next })}
          last={last}
          onLast={changeLast}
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
          major={major}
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

  const stageStyle = sheetLayout ? { '--sheet-shown': `${sheet.creditsInset}px` } : customWidth ? { '--panel-width': `${customWidth}px` } : undefined
  return (
    <SchoolMarks favorites={favorites.ids} compare={state.compare}>
    <div
      ref={stageRef}
      className={folded && !sheetLayout ? 'stage is-folded' : 'stage'}
      // On a phone the map's credits rest on the sheet and move with it.
      style={stageStyle as CSSProperties}
      data-dragging={sheetLayout && sheet.dragging ? '' : undefined}
    >
      <MapView
        major={major}
        theme={theme}
        place={page ? null : origin}
        ring={ring}
        area={mapArea}
        near={page ? pageSchool : mapped}
        metric={metric}
        onRegion={whole && !focus && !page && !info && !rate && (!sheetLayout || sheet.detent === 'peek') ? focusState : undefined}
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
            view: now.view === 'rate' || now.view === 'cost' ? now.view : 'near',
          }))
          startFrom(place)
        }}
        tip={!sheetLayout}
        picking={picking}
        onCancelPick={() => setPicking(false)}
      />
      {!sheetLayout && keyOf(page ? pageSchool : shown, true)}

      {sheetLayout && (
        <header className="summary">
          <span>
            {page ? <b>{shortName(page.name)}</b> : (
              <button className="summary__major" type="button" disabled={!fields} onClick={() => editSearch('major')}>
                <b>{major?.name ?? (allMajors ? ALL_NAME : 'Gradvane')}</b>
                <Icon name="down" size={12} />
              </button>
            )}
            <span>{page ? 'All majors' : whole ? 'Whole US' : `Near ${from!.label} · ${miles} miles`}</span>
          </span>
          <span className="summary__tools">
            <button type="button" className="btn" disabled={!fields} onClick={() => {
              if (!from && !page) editSearch('from')
              else changeRef.current?.showModal()
            }}>
              {!from && !page ? 'Add a town' : 'Edit search'}
            </button>
            <span ref={setMenuSlot}>{page && !info ? null : menu(info || rate ? null : download)}</span>
          </span>
        </header>
      )}

      {folded && !sheetLayout && (
        <button type="button" className="btn unfold" ref={unfoldRef} onClick={() => setFolded(false)}>
          <Icon name="panel" />
          Show list
          {filtered && !page && !info && listReady && <span className="unfold__filters"><Icon name="filter" size={14} />{filters.length} {filters.length === 1 ? 'filter' : 'filters'}</span>}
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
        {sheetLayout && listReady && !page && !info && resultActions}
        <div className="panel__body">
          {head}
          {info ? (
            <InfoPage
              page={info}
              back={page ? shortName(page.name) : major || allMajors ? listName : 'the list'}
              onBack={back}
              onGo={openInfo}
            />
          ) : page && base && (major || allMajors) ? (
            <SchoolPage
              base={base}
              school={page}
              activeMajor={majorId}
              majorTable={state.majorTable}
              onMajorTable={(majorTable) => change({ majorTable })}
              income={income}
              onIncome={setIncome}
              key={page.id}
              saved={favorites.ids.includes(page.id)}
              onFavorite={() => favorites.toggle(page.id)}
              renderMenu={sheetLayout && menuSlot ? (save) => createPortal(menu(save), menuSlot) : undefined}
              back={listName}
              narrow={narrow}
              onBack={back}
              onData={() => openInfo('data')}
              onMajor={(id) => {
                const sameMajor = id === majorId
                const program = sameMajor && byId.get(page.id)
                // On a school page the cost limits are saved but only applied back in the list.
                if ((focus && focus !== page.state) || (program && !inList(program, { ...applied, limits }))) setReview(page.id)
                change({ major: id, view: 'near', band: sameMajor ? state.band : null, costYear: sameMajor ? state.costYear : 'auto' })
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
                  {!sheetLayout && resultActions}
                  {peek && shortlist}
                  <div className="panel__scroll">{rate ? rateView : nearView}</div>
                  <PanelFoot notes={notes} onData={() => openInfo('data')} onDownload={rate ? null : download} />
                </>
              )}
            </>
          )}
        </div>
      </main>

      {reviewing && !page && !info && !rate && (
        <OutsideList school={reviewing} filters={applied} focusName={focusName} costStatus={budget.status}
          onClose={() => setReview(null)}
          onPage={() => {
            setReview(null)
            setSearching(false)
            openPage(reviewing.id)
          }}
          onApply={(changes) => showSchool(reviewing.id, changes)} />
      )}
      {state.comparing && compared.length > 0 && listReady && (
        <Comparison
          schools={compared}
          income={income}
          onIncome={setIncome}
          closeLabel={page || info || rate ? 'Done' : 'Back to list'}
          programs={byId}
          major={major}
          origin={origin}
          onRemove={toggleCompare}
          onClose={() => change({ comparing: false })}
        />
      )}
      {!sheetLayout && !folded && <PanelDivider stage={stageRef} width={panelWidth} onWidth={setCustomWidth} />}
      {favorites.temporary && !showSaved && <p role="status" className="temporary">Favorites will be lost when you reload. Browser storage is unavailable.</p>}
      {showSaved && (
        <Favorites schools={savedSchools} compared={compared} onCompare={(ids) => {
          setShowSaved(false)
          change({ compare: ids, comparing: true })
        }} temporary={favorites.temporary} onRemove={favorites.toggle} onClose={() => setShowSaved(false)} onPage={(id) => {
          setShowSaved(false)
          if (page || info) change({ view: 'school', school: id })
          else openPage(id)
          if (sheetLayout) sheet.setDetent('half')
        }} />
      )}
      {!sheetLayout && filtering && <BudgetDialog {...budget} shown={shown.length} onClose={() => setFiltering(false)} />}
      {sheetLayout && (
        <FilterSheet
          plot={plot}
          budget={budget}
          choice={choice}
          open={filtering}
          onClose={() => setFiltering(false)}
          last={last}
          band={band}
          onBand={(next) => change({ band: next, school: null })}
          all={allMajors}
          onLast={changeLast}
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
    </SchoolMarks>
  )
}
