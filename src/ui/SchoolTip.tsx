import type { Program } from '../data/types'
import { money } from '../lib/pay'
import { shortName } from '../lib/programs'
import { aboveLine, admitsText, campusLine, countedLine } from '../lib/wording'

/**
 * What a school says when it is pressed: its pay, how many applicants it admits, how many graduates the pay is for, and where its figure is filed.
 * In the list of all majors it says how many of its majors are above the US median in place of pay.
 */
export function SchoolTip({ program, filed, all = false }: { program: Program; filed: string | null; all?: boolean }) {
  return (
    <>
      <b>
        {shortName(program.name)}
        {!all && program.year4 !== null && ` · ${money(program.year4)} 4 years out`}
        {!all && program.year4 === null && program.year1 === null && ' · earnings not shown'}
        {program.admits !== null && ` · ${admitsText(program.admits)}`}
      </b>
      {!all && program.year1 !== null && <span>{money(program.year1)} 1 year out</span>}
      {all && <span>{aboveLine(program)}</span>}
      {campusLine(program, all) && <span>{campusLine(program, all)}</span>}
      {countedLine(program) && <span>{countedLine(program)}</span>}
      {filed && <span>Filed under {filed}</span>}
    </>
  )
}
