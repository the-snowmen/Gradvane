// Reads design tokens, such as `--accent`, from tokens.css. Colors live in that
// file only, so code that needs a color as a value (the map, the browser's
// toolbar color) asks for it here.

import type { Theme } from './theme'

/** The rules of tokens.css: the dark values on `:root`, and the light ones that replace some of them. */
let tokenRules: Record<Theme, CSSStyleDeclaration[]> | null = null

function readTokenRules(): Record<Theme, CSSStyleDeclaration[]> {
  const rules: Record<Theme, CSSStyleDeclaration[]> = { dark: [], light: [] }
  for (const sheet of document.styleSheets) {
    let list: CSSRuleList
    try {
      list = sheet.cssRules
    } catch {
      continue // A style sheet from another site cannot be read.
    }
    for (const rule of list) {
      if (!(rule instanceof CSSStyleRule)) continue
      const selector = rule.selectorText.replaceAll(/['"]/g, '')
      if (selector === ':root') rules.dark.push(rule.style)
      else if (selector === ':root[data-theme=light]') rules.light.push(rule.style)
    }
  }
  // A later rule wins over an earlier one, as it does on the page.
  rules.dark.reverse()
  rules.light.reverse()
  // Light falls back to the values it does not replace.
  rules.light.push(...rules.dark)
  return rules
}

/**
 * The value of a design token in one theme, whatever theme the page is in.
 * The map is restyled for a theme before the page has switched to it.
 */
export function token(name: string, theme: Theme): string {
  tokenRules ??= readTokenRules()
  for (const rule of tokenRules[theme]) {
    const value = rule.getPropertyValue(name).trim()
    if (value) return value
  }
  // The rules could not be read: use the page's own value.
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  if (!value) throw new Error(`tokens.css has no value for ${name}. Run "npm run tokens" to refresh the copy.`)
  return value
}

/** A token that holds a length in pixels, such as `--panel-w`, as a number. Lengths are the same in both themes. */
export function tokenPx(name: string): number {
  const value = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name))
  if (!Number.isFinite(value)) throw new Error(`The token ${name} is not a length in pixels`)
  return value
}
