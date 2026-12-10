import { Icon } from './Icon'

/** The button back to what was shown before a page: "Accounting near La Crosse". Read out as "Back to …". */
export function BackButton({ to, onBack }: { to: string; onBack: () => void }) {
  return (
    <div className="back">
      <button type="button" className="btn btn--small" aria-label={`Back to ${to}`} onClick={onBack}>
        <Icon name="back" size={14} />
        {to}
      </button>
    </div>
  )
}
