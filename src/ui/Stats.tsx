import type { Stat } from '../lib/wording'

/** A row of figures, each with its few words: "13 schools teach it". Read out as one line each. */
export function Stats({ stats, className = '', testId }: { stats: readonly Stat[]; className?: string; testId?: string }) {
  return (
    <div className={`stats ${className}`} role="status" data-testid={testId}>
      {stats.map((stat) => (
        <p key={stat.label} className="stat">
          <b>{stat.value}</b> <span>{stat.label}</span>
        </p>
      ))}
    </div>
  )
}
