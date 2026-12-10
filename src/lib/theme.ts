import { useCallback, useLayoutEffect, useState } from 'react'

import { token } from './tokens'
import { useMediaQuery } from './useMediaQuery'

export type Theme = 'light' | 'dark'
/** What a person chose in the theme menu. "auto" follows the device. */
export type ThemeChoice = 'auto' | Theme

/** Where the browser keeps the choice. index.html reads the same key before first paint. */
export const THEME_KEY = 'gradvane.theme'

/** A stored choice, or "auto" when there is none or it is not one of the three. */
export function choiceFrom(stored: string | null): ThemeChoice {
  return stored === 'light' || stored === 'dark' ? stored : 'auto'
}

/** The theme to draw: a choice of light or dark wins over the device. */
export function themeFor(choice: ThemeChoice, deviceDark: boolean): Theme {
  return choice === 'auto' ? (deviceDark ? 'dark' : 'light') : choice
}

/** Storage can be blocked, as in some private windows: then the choice lasts while the page is open. */
function readStored(): string | null {
  try {
    return window.localStorage.getItem(THEME_KEY)
  } catch {
    return null
  }
}

function store(choice: ThemeChoice): void {
  try {
    if (choice === 'auto') window.localStorage.removeItem(THEME_KEY)
    else window.localStorage.setItem(THEME_KEY, choice)
  } catch {
    // Nothing to do: the choice still holds until the page closes.
  }
}

/** The theme and the choice behind it. index.html applies the theme before first paint; this keeps it in step. */
export function useTheme(): { theme: Theme; choice: ThemeChoice; choose: (choice: ThemeChoice) => void } {
  const deviceDark = useMediaQuery('(prefers-color-scheme: dark)')
  const [choice, setChoice] = useState<ThemeChoice>(() => choiceFrom(readStored()))
  const theme = themeFor(choice, deviceDark)
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', token('--bg', theme))
  }, [theme])
  const choose = useCallback((next: ThemeChoice) => {
    store(next)
    setChoice(next)
  }, [])
  return { theme, choice, choose }
}
