import type { Major, Program } from '../data/types'
import { money } from '../lib/pay'
import { missingNote, shortName } from '../lib/programs'
import { useSchoolMarks } from './SchoolMarks'
import { aboveLine, admitsText, campusLine, countedLine } from '../lib/wording'

/**
 * What a school says when it is pressed: its pay, how many applicants it admits, how many graduates the pay is for, and where its figure is filed.
 * In the list of all majors it says how many of its majors are above the US median in place of pay.
 */
export function SchoolTip({ program, major, filed, all = false }: { program: Program; major: Major | null; filed: string | null; all?: boolean }) {
  const status = useSchoolMarks().get(program.id)
  const missing = !all && (program.code ? missingNote(major, program) : 'No data for this major')
  return (
    <>
      <b>
        {shortName(program.name)}
        {!all && program.year4 !== null && ` · ${money(program.year4)} 4 years out`}
        {program.admits !== null && ` · ${admitsText(program.admits)}`}
      </b>
      {!all && program.year1 !== null && <span>{money(program.year1)} 1 year out</span>}
      {missing && <span>{missing}</span>}
      {status && <span>{[status.saved && 'Favorite', status.compared && 'In comparison'].filter(Boolean).join(' · ')}</span>}
      {all && <span>{aboveLine(program)}</span>}
      {campusLine(program, all) && <span>{campusLine(program, all)}</span>}
      {countedLine(program) && <span>{countedLine(program)}</span>}
      {filed && <span>Filed under {filed}</span>}
    </>
  )
}
