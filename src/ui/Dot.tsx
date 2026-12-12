/** How large the mark of a school without pay is, beside dots of a size. */
export const small = (r: number): number => Math.max(2.5, r * 0.44)

/** The mark of a school, the same on the map, in the list and in the key. A part of an SVG. */
export function Dot({ step, ramp = false, r = 8, on = false, x = 0, y = 0 }: {
  /** Violet ranges represent four-year pay. First-year points are hollow. Null is an unreported metric. */
  step: number | 'plain' | 'year1' | null
  ramp?: boolean
  r?: number
  on?: boolean
  x?: number
  y?: number
}) {
  return (
    <>
      {on && <circle className="dot-on" cx={x} cy={y} r={(step === null ? small(r) : r) + 4} />}
      {step === null ? <circle className="dot-none" cx={x} cy={y} r={small(r)} />
        : step === 'year1' ? <circle className="year1" cx={x} cy={y} r={r} />
          : <circle className={step === 'plain' ? 'dot dot--plain' : `dot ${ramp ? 'ramp' : 'pay'}-${step}`} cx={x} cy={y} r={r} />}
    </>
  )
}
