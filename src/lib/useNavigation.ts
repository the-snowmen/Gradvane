import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'

import { readState, writeState, type AppState } from './urlState'

type View = AppState['view']
type Origin = 'near' | 'rate' | 'cost' | 'school'
type Page = Exclude<View, 'near' | 'rate' | 'cost'>

interface Position {
  body: number
  panel: number
  rows: number
  school?: string
}

function position(panel: HTMLElement): Position {
  return {
    body: panel.querySelector('.panel__body')?.scrollTop ?? 0,
    panel: panel.querySelector('.panel__scroll')?.scrollTop ?? 0,
    rows: panel.querySelector('.rows')?.scrollTop ?? 0,
    school: panel.querySelector<HTMLElement>('button.row.is-on')?.dataset.row,
  }
}

/** Search edits replace the current address. A school or the group of information pages
 * gets its own history entry, with the list position stored on the entry we leave. */
export function useNavigation(panel: RefObject<HTMLElement | null>) {
  const [state, setState] = useState(() => readState(location.hash))
  const change = useCallback((part: Partial<AppState>) => setState((now) => ({ ...now, ...part })), [])
  const [parent, setParent] = useState<Origin | null>(() => history.state?.parentView ?? null)
  const restoreRef = useRef<Position | null>(null)
  const stateRef = useRef(state)

  useLayoutEffect(() => {
    stateRef.current = state
    const hash = writeState(state)
    if (location.hash !== hash) {
      const inList = state.view === 'near' || state.view === 'rate' || state.view === 'cost'
      history.replaceState(inList ? null : history.state, '', hash)
      if (inList) setParent(null)
    }
  }, [state])

  useEffect(() => {
    const read = () => {
      restoreRef.current = history.state?.position ?? null
      setParent(history.state?.parentView ?? null)
      setState(readState(location.hash))
    }
    window.addEventListener('popstate', read)
    return () => window.removeEventListener('popstate', read)
  }, [])

  // Keep the callback passed to each memoized school row stable when another row is selected.
  const visit = useCallback((view: Page, school = stateRef.current.school) => {
    const next = { ...stateRef.current, view, school }
    const from = stateRef.current.view
    if (from === 'near' || from === 'rate' || from === 'cost' || from === 'school') {
      const saved = panel.current && position(panel.current)
      history.replaceState({ ...history.state, position: saved }, '')
      history.pushState({ parentView: from }, '', writeState(next))
      setParent(from)
    }
    setState(next)
  }, [panel])

  const back = () => {
    if (parent) history.back()
    else change({ view: 'near' })
  }

  return { state, setState, change, visit, back, parent, restoreRef }
}

/** The phone scrolls the whole sheet. Desktop has separate scroll areas for the panel and rows. */
export function usePanelPosition(panel: RefObject<HTMLElement | null>, view: View, ready: boolean, restoreRef: RefObject<Position | null>) {
  useLayoutEffect(() => {
    const root = panel.current
    if (!root || !ready) return
    const saved = restoreRef.current
    restoreRef.current = null
    const body = root.querySelector('.panel__body')
    const content = root.querySelector('.panel__scroll')
    const rows = root.querySelector('.rows')
    if (body) body.scrollTop = saved?.body ?? 0
    if (content) content.scrollTop = saved?.panel ?? 0
    if (rows && saved) rows.scrollTop = saved.rows
    if (saved?.school) {
      const row = root.querySelector<HTMLButtonElement>('button.row.is-on')
      if (row?.dataset.row === saved.school) {
        row.focus({ preventScroll: true })
        row.scrollIntoView({ block: 'nearest' })
      }
    }
  }, [panel, view, ready, restoreRef])
}
