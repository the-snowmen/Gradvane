// Small line icons for buttons and menus, drawn on a 16 by 16 grid in the color of the text.
// They sit beside a word, or stand for one in a button whose name says it: never alone.

import type { ReactNode } from 'react'

const SHAPES = {
  back: <path d="M9.5 3.5 5 8l4.5 4.5" />,
  check: <path d="M3.5 8.5l3 3 6-7" />,
  down: <path d="M4.5 6.5 8 10l3.5-3.5" />,
  download: <path d="M8 2.5v7.5M4.5 6.5 8 10l3.5-3.5M3 13h10" />,
  filter: <path d="M2.5 4.5h11M4.5 8h7M6.5 11.5h3" />,
  heart: <path d="M8 13.6 2.5 8A3.6 3.6 0 0 1 8 3.4 3.6 3.6 0 0 1 13.5 8Z" />,
  info: (
    <>
      <circle cx="8" cy="8" r="6" />
      <path d="M8 7.3V11" />
      <circle cx="8" cy="5" r=".6" fill="currentColor" />
    </>
  ),
  link: <path d="M6.5 9.5l3-3M7.2 4.3l.9-.9a2.8 2.8 0 0 1 4 4l-.9.9M8.8 11.7l-.9.9a2.8 2.8 0 0 1-4-4l.9-.9" />,
  monitor: (
    <>
      <rect x="2" y="3" width="12" height="8" rx="1" />
      <path d="M6 14h4M8 11v3" />
    </>
  ),
  moon: <path d="M12.5 10A5.5 5.5 0 0 1 6 3.5a5.5 5.5 0 1 0 6.5 6.5z" />,
  more: (
    <>
      <circle cx="3.5" cy="8" r="1.1" fill="currentColor" />
      <circle cx="8" cy="8" r="1.1" fill="currentColor" />
      <circle cx="12.5" cy="8" r="1.1" fill="currentColor" />
    </>
  ),
  panel: (
    <>
      <rect x="2" y="3" width="12" height="10" rx="1.5" />
      <path d="M6.5 3v10" />
    </>
  ),
  reset: <path d="M2 6V2m0 4h4M2 6a6 6 0 1 1 .6 5" />,
  right: <path d="M6.5 3.5 11 8l-4.5 4.5" />,
  search: (
    <>
      <circle cx="7" cy="7" r="4.5" />
      <path d="M10.5 10.5 14 14" />
    </>
  ),
  spot: (
    <>
      <circle cx="8" cy="8" r="4.5" />
      <path d="M8 1v3M8 12v3M1 8h3M12 8h3" />
    </>
  ),
  sun: (
    <>
      <circle cx="8" cy="8" r="2.8" />
      <path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M3.4 12.6l1.1-1.1M11.5 4.5l1.1-1.1" />
    </>
  ),
  theme: (
    <>
      <circle cx="8" cy="8" r="5.5" />
      <path d="M8 2.5a5.5 5.5 0 0 1 0 11z" fill="currentColor" />
    </>
  ),
  up: <path d="M4.5 9.5 8 6l3.5 3.5" />,
  x: <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />,
} satisfies Record<string, ReactNode>

export type IconName = keyof typeof SHAPES

export function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {SHAPES[name]}
    </svg>
  )
}
