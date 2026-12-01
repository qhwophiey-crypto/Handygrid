import { Link } from 'react-router'
import { ROLE_HOME } from '../../features/auth/roles'

/**
 * Role switcher (flow 1: "Shell + role switcher"). A user with several roles
 * moves between their portals; a single-role user sees nothing (nothing to
 * switch to). The current portal is omitted — switching TO where you already
 * are is not a switch. Guards stay the authority: a link is hidden, never a
 * grant.
 *
 * @param {object} props
 * @param {string[]} [props.roles] The user's roles.
 * @param {string} props.currentBasePath The portal the user is in, e.g. '/app'.
 * @returns {JSX.Element | null}
 */
export default function RoleSwitcher({ roles = [], currentBasePath }) {
  const otherPortals = Object.entries(ROLE_HOME)
    .filter(([role, home]) => roles.includes(role) && home !== currentBasePath)
    // Distinct homes only (ADMIN and SUPER_ADMIN share /admin); the role
    // stays on its entry so the switch link knows what it switches to.
    .filter(
      ([, home], index, all) =>
        all.findIndex(([, otherHome]) => otherHome === home) === index,
    )
    .map(([role, home]) => ({ role, home }))

  if (otherPortals.length === 0) return null

  const copy = {
    CUSTOMER: 'Customer dashboard',
    PROVIDER: 'Provider dashboard',
    ADMIN: 'Admin console',
    SUPER_ADMIN: 'Admin console',
  }

  return (
    <>
      {otherPortals.map((portal) => (
        <Link
          key={portal.home}
          to={portal.home}
          className="dropdown-item"
          data-testid={`switch-to-${portal.role.toLowerCase()}`}
        >
          Switch to your {copy[portal.role]}
        </Link>
      ))}
    </>
  )
}
