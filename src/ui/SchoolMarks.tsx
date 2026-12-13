import { createContext, useContext, useMemo, type ReactNode } from 'react'

interface Status {
  saved: boolean
  compared: boolean
}

const Marks = createContext<ReadonlyMap<string, Status>>(new Map())

export function SchoolMarks({ favorites, compare, children }: { favorites: readonly string[]; compare: readonly string[]; children: ReactNode }) {
  const marks = useMemo(() => {
    const byId = new Map<string, Status>()
    for (const id of favorites) byId.set(id, { saved: true, compared: false })
    for (const id of compare) byId.set(id, { saved: byId.has(id), compared: true })
    return byId
  }, [favorites, compare])
  return <Marks value={marks}>{children}</Marks>
}

export const useSchoolMarks = () => useContext(Marks)

const heart = 'M0 5 -4.7 0 A3.1 3.1 0 0 1 0 -4 A3.1 3.1 0 0 1 4.7 0Z'
const diamond = 'M0 -6 6 0 0 6 -6 0Z'

/** Draw on top of the data mark without changing its color, location or hit target. */
export function SchoolMark({ id, status, r, x = 0, y = 0 }: { id: string; status: Status; r: number; x?: number; y?: number }) {
  const side = Math.ceil(r + 3)
  return (
    <g className="school-mark" data-mark={id} transform={`translate(${x} ${y})`} pointerEvents="none" aria-hidden="true">
      {status.compared && <g transform="rotate(45)">
        <rect className="school-mark__halo" width={side * 2} height={side * 2} x={-side} y={-side} rx="2" />
        <rect className="school-mark__compare" width={side * 2} height={side * 2} x={-side} y={-side} rx="2" />
      </g>}
      {status.saved && <path className="school-mark__saved" d={heart} transform={`translate(${r + 2} ${-r - 2})`} />}
    </g>
  )
}

export function MarkKey({ schools }: { schools: readonly { id: string }[] }) {
  const marks = useSchoolMarks()
  if (!marks.size) return null
  const saved = schools.some(({ id }) => marks.get(id)?.saved)
  const compared = schools.some(({ id }) => marks.get(id)?.compared)
  return (
    <>
      {saved && <span className="mark-key"><svg width="14" height="14" aria-hidden="true"><path className="school-mark__saved" d={heart} transform="translate(7 7)" /></svg>Favorite</span>}
      {compared && <span className="mark-key"><svg width="14" height="14" aria-hidden="true"><path className="school-mark__compare" d={diamond} transform="translate(7 7)" /></svg>In comparison</span>}
    </>
  )
}
