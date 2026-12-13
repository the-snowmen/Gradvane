import type { Major } from '../data/types'
import type { PayYear } from '../lib/costPlot'
import { missingPay } from '../lib/programs'

export function MissingPay({ major, id, year }: { major: Major | null; id: string; year: PayYear }) {
  const reason = missingPay(major, id, year)
  return <span className="missing-pay" title={reason}>{reason === 'Withheld for privacy' ? 'Withheld' : 'No data'}</span>
}
