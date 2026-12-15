// A button that opens a short list of choices: the theme, the pages about the app, what the
// last column shows. The list opens on the page, not inside the panel, so a short panel or list
// cannot cut it off.

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

import { Icon, type IconName } from './Icon'

export type MenuChoice = {
  key: string
  label: string
  icon?: IconName
  /** Starts a part of the list: a line over it, and this heading when it has words. */
  section?: string
} & ({ onPick: () => void; checked?: boolean } | { href: string })

function MenuItem({ choice, close }: { choice: MenuChoice; close: () => void }) {
  const label = (
    <>
      {choice.icon && <Icon name={choice.icon} />}
      <span>{choice.label}</span>
    </>
  )
  if ('href' in choice) {
    return (
      <a role="menuitem" href={choice.href} target="_blank" rel="noreferrer" onClick={close}>
        {label}
      </a>
    )
  }
  return (
    <button
      type="button"
      role={choice.checked === undefined ? 'menuitem' : 'menuitemradio'}
      aria-checked={choice.checked}
      onClick={() => {
        choice.onPick()
        close()
      }}
    >
      {label}
      {choice.checked && <Icon name="check" size={14} />}
    </button>
  )
}

/** The gap between the button and the list, and the least room left at the window's edge. */
const GAP = 4
const EDGE = 8

export function Menu({ name, menuName, heading, choices, buttonClass, children, className }: {
  /** The button's name, read out and shown on hover. */
  name: string
  /** The list's name, read out when it opens. */
  menuName: string
  /** A short heading over the choices. */
  heading?: string
  choices: readonly MenuChoice[]
  buttonClass: string
  /** What the button shows: an icon, a word, or both. */
  children: ReactNode
  className?: string
}) {
  // Where the open list is, from the top and the right of the window. Null when it is closed.
  const [spot, setSpot] = useState<{ top: number; right: number } | null>(null)
  const open = spot !== null
  const boxRef = useRef<HTMLSpanElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  const toggle = () => {
    const at = buttonRef.current?.getBoundingClientRect()
    setSpot(open || !at ? null : { top: at.bottom + GAP, right: window.innerWidth - at.right })
  }
  // Over the button when the window ends first. Measured before it paints, so it does not jump.
  useLayoutEffect(() => {
    const menu = menuRef.current
    const at = buttonRef.current?.getBoundingClientRect()
    if (!spot || !menu || !at) return
    const tall = menu.offsetHeight
    const above = at.top - GAP - tall
    const top = spot.top + tall > window.innerHeight - EDGE && above >= EDGE ? above : spot.top
    const right = Math.max(EDGE, Math.min(spot.right, window.innerWidth - menu.offsetWidth - EDGE))
    if (top !== spot.top || right !== spot.right) setSpot({ top, right })
  }, [spot])

  // A press anywhere else closes it, and so does a window that changes size under it.
  useEffect(() => {
    if (!open) return
    const onDown = (event: PointerEvent) => !boxRef.current?.contains(event.target as Node) && !menuRef.current?.contains(event.target as Node) && setSpot(null)
    const onResize = () => setSpot(null)
    document.addEventListener('pointerdown', onDown)
    window.addEventListener('resize', onResize)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      window.removeEventListener('resize', onResize)
    }
  }, [open])
  // An open list starts on the choice in use, or on the first.
  useEffect(() => {
    if (!open) return
    const menu = menuRef.current
    ;(menu?.querySelector<HTMLElement>('[aria-checked="true"]') ?? menu?.querySelector<HTMLElement>('button, a'))?.focus()
  }, [open])

  const close = () => {
    setSpot(null)
    buttonRef.current?.focus()
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (!open) return
    if (event.key === 'Escape' || event.key === 'Tab') return close()
    if (event.key === ' ' && event.target instanceof HTMLAnchorElement) {
      event.preventDefault()
      event.target.click()
      return
    }
    const offered = [...(menuRef.current?.querySelectorAll<HTMLElement>('button, a') ?? [])]
    const at = offered.indexOf(document.activeElement as HTMLElement)
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: -1 }[event.key]
    if (to === undefined) return
    event.preventDefault()
    offered.at(to % offered.length)?.focus()
  }

  return (
    <span className={className} ref={boxRef} onKeyDown={onKeyDown}>
      <button type="button" className={buttonClass + (open ? ' is-open' : '')} ref={buttonRef} aria-haspopup="menu" aria-expanded={open} aria-label={name} title={name} onClick={toggle}>
        {children}
      </button>
      {/* Its key presses still reach the handler above: React passes them up through the portal. */}
      {spot &&
        createPortal(
          <div className="menu" ref={menuRef} role="menu" aria-label={menuName} style={spot}>
            {heading && (
              <p className="menu__heading" aria-hidden="true">
                {heading}
              </p>
            )}
            {choices.map((choice) => [
              choice.section !== undefined && (
                <p key={`${choice.key}-section`} className="menu__section" aria-hidden="true">
                  {choice.section}
                </p>
              ),
              <MenuItem key={choice.key} choice={choice} close={close} />,
            ])}
          </div>,
          document.body,
        )}
    </span>
  )
}
