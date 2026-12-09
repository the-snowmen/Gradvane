/** How large the mark of a school without pay is, beside dots of a size. */
const small = (r: number): number => Math.max(2.5, r * 0.44)

/** The mark of a school, the same on the map, in the list and in the key. A part of an SVG. */
export function Dot({ step, r = 8, on = false, x = 0, y = 0 }: {
  /** Pay range, 1 to 4, highest first. Null is a school that shows no pay: a small gray dot. */
  step: number | null
  r?: number
  on?: boolean
  x?: number
  y?: number
}) {
  return (
    <>
      {on && <circle className="dot-on" cx={x} cy={y} r={(step === null ? small(r) : r) + 4} />}
      {step === null ? <circle className="dot-none" cx={x} cy={y} r={small(r)} /> : <circle className={`dot pay-${step}`} cx={x} cy={y} r={r} />}
    </>
  )
}
