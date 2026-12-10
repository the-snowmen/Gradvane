// The panel's heading: the app's name, and the buttons that act on the whole page.

import type { ThemeChoice } from '../lib/theme'
import { Icon } from './Icon'
import { INFO, type Info } from './InfoPage'
import { Menu } from './Menu'

/** The theme menu's choices, in its order. */
const THEMES = [
  ['auto', 'Match this device', 'monitor'],
  ['light', 'Light', 'sun'],
  ['dark', 'Dark', 'moon'],
] as const satisfies readonly (readonly [ThemeChoice, string, 'monitor' | 'sun' | 'moon'])[]

const PAGES: readonly Info[] = ['about', 'data', 'credits']

interface Tools {
  theme: ThemeChoice
  onTheme: (choice: ThemeChoice) => void
  onInfo: (page: Info) => void
}

/** The theme, and the pages about the app, in one menu: over the map on a phone. */
export function PageMenu({ theme, onTheme, onInfo }: Tools) {
  return (
    <Menu
      buttonClass="btn btn--icon btn--quiet"
      name="Theme, about, data"
      menuName="Theme, about, data"
      heading="Theme"
      choices={[
        ...THEMES.map(([key, label, icon]) => ({ key, label, icon, checked: key === theme, onPick: () => onTheme(key) })),
        ...PAGES.map((page, i) => ({ key: page, label: INFO[page], section: i === 0 ? '' : undefined, onPick: () => onInfo(page) })),
      ]}
    >
      <Icon name="more" />
    </Menu>
  )
}

/** The theme, and the pages about the app, in two menus: in the panel's heading. */
function PageTools({ theme, onTheme, onInfo }: Tools) {
  return (
    <>
      <Menu
        buttonClass="btn btn--icon btn--quiet"
        name="Theme"
        menuName="Theme"
        heading="Theme"
        choices={THEMES.map(([key, label, icon]) => ({ key, label, icon, checked: key === theme, onPick: () => onTheme(key) }))}
      >
        <Icon name="theme" />
      </Menu>
      <Menu buttonClass="btn btn--icon btn--quiet" name="About, data and credits" menuName="About, data and credits" choices={PAGES.map((page) => ({ key: page, label: INFO[page], onPick: () => onInfo(page) }))}>
        <Icon name="more" />
      </Menu>
    </>
  )
}

export function PanelHead({ onHide, hideRef, tools, ...rest }: Tools & {
  /** Puts the panel away. None where it cannot be, on a phone. */
  onHide?: () => void
  hideRef?: React.Ref<HTMLButtonElement>
  /** Whether the heading has the page's buttons. Not on a phone, where they are over the map. */
  tools: boolean
}) {
  return (
    <header className="name">
      <h1>Gradvane</h1>
      <span>College earnings by major</span>
      {tools && (
        <span className="name__tools">
          {onHide && (
            <button type="button" className="btn btn--icon btn--quiet" ref={hideRef} aria-label="Hide the panel" title="Hide the panel" onClick={onHide}>
              <Icon name="panel" />
            </button>
          )}
          <PageTools {...rest} />
        </span>
      )}
    </header>
  )
}
