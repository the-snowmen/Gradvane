import type { Program } from '../data/types'
import { money } from '../lib/pay'
import { shortName } from '../lib/programs'
import { admitsText, campusLine, countedLine } from '../lib/wording'

/** What a school says when it is pressed: its pay, how many applicants it admits, how many graduates the pay is for, and where its figure is filed. */
export function SchoolTip({ program, filed }: { program: Program; filed: string | null }) {
  return (
    <>
      <b>
        {shortName(program.name)} · {program.year4 === null ? 'earnings not shown' : money(program.year4)}
        {program.admits !== null && ` · ${admitsText(program.admits)}`}
      </b>
      {campusLine(program) && <span>{campusLine(program)}</span>}
      {countedLine(program) && <span>{countedLine(program)}</span>}
      {filed && <span>Filed under {filed}</span>}
    </>
  )
}
