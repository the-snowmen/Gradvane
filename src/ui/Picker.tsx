import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'

export interface Choice {
  id: string
  content: ReactNode
}

interface Props {
  autoFocus?: boolean
  label: string
  /** What is chosen now. It shows while the field is not in use. */
  value: string
  placeholder?: string
  /** Whether the field looks like a menu. */
  menu?: boolean
  /** The choices for what is typed; null while they load. */
  choices: readonly Choice[] | null
  /** Said under the choices, or in place of them. */
  hint: ReactNode
  /** Told what the field says: what is chosen when it is opened, then what is typed. */
  onType: (typed: string) => void
  onPick: (id: string) => void
  onOpen: (open: boolean) => void
  /** Shown as a button that empties the field, when it has something in it. */
  onClear?: () => void
  /** What the clear button says to a screen reader. */
  clearName?: string
  /** The label is for screen readers only: the placeholder says what the field is for. */
  quiet?: boolean
  /** A choice under the matches that is always there, typed in or not, and what it does. */
  last?: { content: ReactNode; onChoose: () => void }
}

/** A text field with a list of matches under it. */
export function Picker({ autoFocus, label, value, placeholder, menu, choices, hint, onType, onPick, onOpen, onClear, clearName, quiet, last }: Props) {
  const id = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [active, setActive] = useState(0)
  // Whether the choice under the matches is the active one, in place of a match.
  const [atLast, setAtLast] = useState(false)

  const start = () => {
    if (open) return
    setText(value)
    setActive(0)
    setAtLast(false)
    setOpen(true)
    onType(value)
    onOpen(true)
  }
  const stop = () => {
    setOpen(false)
    onOpen(false)
  }
  const pick = (choice: Choice | undefined) => {
    if (!choice) return
    onPick(choice.id)
    stop()
    inputRef.current?.blur()
  }
  const chooseLast = () => {
    stop()
    inputRef.current?.blur()
    last?.onChoose()
  }
  // The arrow keys go through the matches, then the choice under them, and around again.
  const step = (by: 1 | -1) => {
    const count = choices?.length ?? 0
    const total = count + (last ? 1 : 0)
    if (total === 0) return
    const next = ((atLast ? count : active) + by + total) % total
    setAtLast(next === count)
    if (next < count) setActive(next)
  }

  // The old text is selected, so typing replaces it.
  useEffect(() => {
    if (open) inputRef.current?.select()
  }, [open])

  useEffect(() => {
    if (open) listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [active, atLast, open])

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) start()
      else step(event.key === 'ArrowDown' ? 1 : -1)
    } else if (event.key === 'Enter' && open) {
      event.preventDefault()
      if (atLast) chooseLast()
      else pick(choices?.[active])
    } else if (event.key === 'Escape' && open) {
      // Not for the window the field may be in.
      event.preventDefault()
      event.stopPropagation()
      stop()
      inputRef.current?.blur()
    }
  }

  return (
    <div className={`picker${open ? ' is-open' : ''}${menu ? ' picker--menu' : ''}${onClear && value && !open ? ' picker--clear' : ''}`}>
      <label className={quiet ? 'quiet' : 'label'} htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        ref={inputRef}
        className="input"
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={!open ? undefined : atLast ? `${id}-last` : choices?.[active] ? `${id}-${active}` : undefined}
        autoFocus={autoFocus}
        autoComplete="off"
        spellCheck={false}
        placeholder={placeholder}
        value={open ? text : value}
        onFocus={start}
        onClick={start}
        onBlur={() => open && stop()}
        onChange={(event) => {
          if (!open) start()
          setText(event.target.value)
          setActive(0)
          setAtLast(false)
          onType(event.target.value)
        }}
        onKeyDown={onKeyDown}
      />
      {onClear && value && !open && (
        <button type="button" className="clear" aria-label={clearName ?? `Clear ${label.toLowerCase()}`} title={clearName} onClick={onClear}>
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
            <path d="M1 1l8 8M9 1 1 9" />
          </svg>
        </button>
      )}
      {open && (
        // Pressing the list must not take the focus from the field, which would close it.
        <div className="drop" onMouseDown={(event) => event.preventDefault()}>
          {/* The matches scroll. The choice under them stays in view. */}
          <div className="drop__box" id={`${id}-list`} role="listbox" aria-label={label}>
            <div className="drop__list" role="presentation" ref={listRef}>
              {choices?.map((choice, i) => (
                <div
                  key={choice.id}
                  id={`${id}-${i}`}
                  className="found"
                  role="option"
                  aria-selected={!atLast && i === active}
                  onPointerMove={() => {
                    setActive(i)
                    setAtLast(false)
                  }}
                  onClick={() => pick(choice)}
                >
                  {choice.content}
                </div>
              ))}
            </div>
            {last && (
              <div id={`${id}-last`} className="found found--last" role="option" aria-selected={atLast} onPointerMove={() => setAtLast(true)} onClick={chooseLast}>
                {last.content}
              </div>
            )}
          </div>
          <p className="drop__hint" role="status">
            {hint}
          </p>
        </div>
      )}
    </div>
  )
}
