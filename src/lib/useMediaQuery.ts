import { useEffect, useState } from 'react'

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches)

  useEffect(() => {
    const list = window.matchMedia(query)
    const onChange = () => setMatches(list.matches)
    onChange()
    list.addEventListener('change', onChange)
    return () => list.removeEventListener('change', onChange)
  }, [query])

  return matches
}

/** The panel is a sheet under the map. app.css has the same width. */
export const SHEET_QUERY = '(max-width: 960px)'
/** Too narrow for a column for each figure. */
export const NARROW_QUERY = '(max-width: 640px)'
/** Wide enough for the chart of the spread over the list. */
export const CHART_QUERY = '(min-width: 768px)'

/** Read at the moment of use, so a change to the system setting applies to the next camera move. */
export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
