import { mapStep, type Metric } from '../lib/explore'
import type { Near } from '../lib/programs'
import { AWAY } from '../lib/wording'
import { Dot } from '../ui/Dot'
import { SchoolMark, useSchoolMarks } from '../ui/SchoolMarks'
import outlines from './insets.json'

interface Props {
  schools: readonly Near[]
  all: boolean
  metric: Metric
  onFocus: (code: string) => void
}

export function Regions({ schools, all, metric, onFocus }: Props) {
  const marks = useSchoolMarks()
  const regions = Object.entries(outlines).map(([code, shape]) => ({
    code, shape, matches: schools.filter((school) => school.state === code),
  })).filter(({ matches }) => matches.length)
  if (!regions.length) return null
  return (
    <div className="regions" role="group" aria-label="Schools outside the contiguous US">
      {regions.map(({ code, shape, matches }) => (
        <button type="button" key={code} onClick={() => onFocus(code)}
          aria-label={`Show ${matches.length} ${matches.length === 1 ? 'school' : 'schools'} in ${AWAY[code]}`}>
          <svg viewBox="0 0 88 44" aria-hidden="true">
            <path d={shape.path} />
            {matches.map((school) => (
              <Dot key={school.id} step={mapStep(school, all, metric)} ramp={metric !== 'pay'} r={3}
                x={44 + (school.lon - shape.lon) * shape.dx} y={22 - (school.lat - shape.lat) * shape.dy} />
            ))}
            {matches.map((school) => {
              const status = marks.get(school.id)
              return status && <SchoolMark key={school.id} id={school.id} status={status} r={2}
                x={44 + (school.lon - shape.lon) * shape.dx} y={22 - (school.lat - shape.lat) * shape.dy} />
            })}
          </svg>
          <span>{AWAY[code]} <b>{matches.length}</b></span>
        </button>
      ))}
    </div>
  )
}
