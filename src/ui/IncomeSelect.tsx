import { INCOMES } from '../lib/wording'

export interface IncomeChoice {
  income: number | null
  onIncome: (value: number | null) => void
}

export function IncomeSelect({ income, onIncome, describedBy }: IncomeChoice & { describedBy?: string }) {
  return (
    <label className="income-select">
      Family income
      <select aria-describedby={describedBy} autoComplete="off" value={income ?? ''} onChange={(event) => onIncome(event.target.value === '' ? null : Number(event.target.value))}>
        <option value="">All incomes</option>
        {INCOMES.map((name, i) => <option key={name} value={i}>{name}</option>)}
      </select>
    </label>
  )
}
