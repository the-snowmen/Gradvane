// The panel's last line: the notes on the figures one press away, and what can be taken away
// from the page: the list as a file, and a link to what is shown.

import { useEffect, useId, useRef, useState } from 'react'

import { Icon } from './Icon'
import { Rich } from './Rich'

/** How long "Link copied" stays on the button. */
const COPIED_FOR = 2000

export function PanelFoot({ notes, onData, onDownload }: {
  /** The points "About these figures" opens. Words between ** marks are bold. */
  notes: readonly string[]
  /** Opens the Data page, which the last note names. */
  onData: () => void
  /** Saves the list as a file. None when there is no list. */
  onDownload: (() => void) | null
}) {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const id = useId()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const popRef = useRef<HTMLDivElement>(null)

  // Escape or a press anywhere else closes the notes.
  useEffect(() => {
    if (!open) return
    const onDown = (event: PointerEvent) => !popRef.current?.contains(event.target as Node) && !buttonRef.current?.contains(event.target as Node) && setOpen(false)
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      buttonRef.current?.focus()
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  useEffect(() => {
    if (!copied) return
    const done = window.setTimeout(() => setCopied(false), COPIED_FOR)
    return () => window.clearTimeout(done)
  }, [copied])

  // The address holds everything that is shown, so it is the link.
  const copy = () =>
    navigator.clipboard.writeText(window.location.href).then(
      () => setCopied(true),
      () => setCopied(false),
    )

  return (
    <footer className="foot">
      <button type="button" className={open ? 'btn btn--quiet is-open' : 'btn btn--quiet'} ref={buttonRef} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <Icon name="info" />
        About these figures
      </button>
      <span className="foot__space" />
      {onDownload && (
        <button type="button" className="btn" onClick={onDownload}>
          <Icon name="download" />
          Download CSV
        </button>
      )}
      <button type="button" className="btn" onClick={copy}>
        <Icon name={copied ? 'check' : 'link'} />
        <span aria-live="polite">{copied ? 'Link copied' : 'Copy link'}</span>
      </button>
      <div className="pop" id={id} ref={popRef} role="region" aria-label="About these figures" hidden={!open}>
        <button type="button" className="btn btn--icon btn--quiet btn--small pop__close" aria-label="Close" title="Close" onClick={() => setOpen(false)}>
          <Icon name="x" />
        </button>
        <h2>About these figures</h2>
        <ul>
          {notes.map((note, i) =>
            i === notes.length - 1 && note.endsWith('More on the Data page.') ? (
              <li key={note}>
                <Rich text={note.replace('More on the Data page.', '')} />
                <button type="button" className="btn btn--small" onClick={onData}>
                  Data page
                  <Icon name="right" size={14} />
                </button>
              </li>
            ) : (
              <li key={note}>
                <Rich text={note} />
              </li>
            ),
          )}
        </ul>
      </div>
    </footer>
  )
}
