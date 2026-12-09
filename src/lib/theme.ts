import { useLayoutEffect } from 'react'

import { token } from './tokens'
import { useMediaQuery } from './useMediaQuery'

export type Theme = 'light' | 'dark'

/** The device's light or dark setting. index.html applies it before first paint; this keeps it in step. */
export function useTheme(): Theme {
  const theme: Theme = useMediaQuery('(prefers-color-scheme: dark)') ? 'dark' : 'light'
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', token('--bg', theme))
  }, [theme])
  return theme
}
