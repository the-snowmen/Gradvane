/** The mark of a school, the same on the map, in the list and in the keys. A part of an SVG. */
export function Dot({ step, r = 8, shared = false, on = false, x = 0, y = 0 }: {
  /** Color step, 1 to 5. Null is a school that shows no pay. */
  step: number | null
  r?: number
  /** One figure for several campuses: a ring instead of a full dot. */
  shared?: boolean
  on?: boolean
  x?: number
  y?: number
}) {
  return (
    <>
      {on && <circle className="dot-on" cx={x} cy={y} r={r + 4} />}
      {step === null ? (
        <circle className="dot-none" cx={x} cy={y} r={r - 2} />
      ) : shared ? (
        <circle className={`dot-shared ramp-line-${step}`} cx={x} cy={y} r={r - 1.5} />
      ) : (
        <circle className={`dot ramp-${step}`} cx={x} cy={y} r={r} />
      )}
    </>
  )
}
