import { Nav } from 'react-bootstrap'
import { NavLink } from 'react-router'
import { navFromRegistry, navTarget } from '../../portals/navFromRegistry'

/**
 * Portal navigation rendered from the registry (route map: nav order comes
 * from `nav.order`, so a new page appears by appending one entry). Vertical
 * list beside the content on large screens; a horizontally scrollable pill
 * strip above it on small ones. `NavLink` sets `aria-current="page"` on the
 * active item — the current screen is announced, not just coloured.
 *
 * @param {object} props
 * @param {string} props.basePath Portal base path, e.g. '/app'.
 * @param {string} props.portalLabel Accessible name for the nav landmark.
 * @param {{ path: string, nav: { label: string, order: number } }[]} props.entries
 *   The portal registry.
 * @returns {JSX.Element}
 */
export default function PortalNav({ basePath, portalLabel, entries }) {
  const ordered = navFromRegistry(entries)
  return (
    <Nav
      className="hg-portal-nav flex-nowrap flex-lg-column gap-1"
      aria-label={`${portalLabel} navigation`}
      variant="pills"
      as="nav"
    >
      {ordered.map((entry) => (
        <Nav.Link
          key={entry.path || 'index'}
          as={NavLink}
          to={navTarget(basePath, entry.path)}
          end={entry.path === ''}
          className="hg-portal-nav-link text-nowrap"
        >
          {entry.nav.label}
        </Nav.Link>
      ))}
    </Nav>
  )
}
