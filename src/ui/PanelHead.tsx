// The panel's heading: the app's name, and the buttons that act on the whole page.

import type { ThemeChoice } from '../lib/theme'
import { Icon } from './Icon'
import { INFO, type Info } from './InfoPage'
import { Menu, type MenuChoice } from './Menu'
import { useCopyLink } from './useCopyLink'

/** The theme menu's choices, in its order. */
const THEMES = [
  ['auto', 'Match this device', 'monitor'],
  ['light', 'Light', 'sun'],
  ['dark', 'Dark', 'moon'],
] as const satisfies readonly (readonly [ThemeChoice, string, 'monitor' | 'sun' | 'moon'])[]

const PAGES: readonly Info[] = ['about', 'data', 'credits']
const REPOSITORY = 'https://github.com/the-snowmen/Gradvane'

interface Tools {
  saved: number
  onFavorites: () => void
  theme: ThemeChoice
  onTheme: (choice: ThemeChoice) => void
  onInfo: (page: Info) => void
}

/** The theme, and the pages about the app, in one menu: over the map on a phone. */
export function PageMenu({ saved, onFavorites, theme, onTheme, onInfo, onDownload }: Tools & { onDownload: (() => void) | null }) {
  const { copy, copied, fallback } = useCopyLink()
  const actions: MenuChoice[] = [{ key: 'copy', label: 'Copy link', icon: 'link', onPick: copy }]
  if (onDownload) actions.push({ key: 'csv', label: 'Download CSV', icon: 'download', onPick: onDownload })
  return (
    <>
      {fallback}
      {copied && <span className="copy-status" role="status">Link copied</span>}
      <Menu
        buttonClass="btn btn--icon btn--quiet"
        name="Share, theme and information"
        menuName="Share, theme and information"
        choices={[
          ...actions,
          { key: 'favorites', label: `Favorites (${saved})`, icon: 'heart', onPick: onFavorites },
          { key: 'github', label: 'View on GitHub', icon: 'github', href: REPOSITORY },
          ...THEMES.map(([key, label, icon], i) => ({ key, label, icon, section: i === 0 ? 'Theme' : undefined, checked: key === theme, onPick: () => onTheme(key) })),
          ...PAGES.map((page, i) => ({ key: page, label: INFO[page], section: i === 0 ? '' : undefined, onPick: () => onInfo(page) })),
        ]}
      >
        <Icon name="more" />
      </Menu>
    </>
  )
}

/** The theme, and the pages about the app, in two menus: in the panel's heading. */
function PageTools({ saved, onFavorites, theme, onTheme, onInfo }: Tools) {
  return (
    <>
      <button type="button" className="btn btn--icon btn--quiet favorite" data-saved={saved > 0} aria-label={`Favorites (${saved})`} title={`Favorites (${saved})`} onClick={onFavorites}>
        <Icon name="heart" />
      </button>
      <Menu
        buttonClass="btn btn--icon btn--quiet"
        name="Theme"
        menuName="Theme"
        heading="Theme"
        choices={THEMES.map(([key, label, icon]) => ({ key, label, icon, checked: key === theme, onPick: () => onTheme(key) }))}
      >
        <Icon name="theme" />
      </Menu>
      <a className="btn btn--icon btn--quiet" href={REPOSITORY} target="_blank" rel="noreferrer" aria-label="View source on GitHub" title="View source on GitHub">
        <Icon name="github" />
      </a>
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
