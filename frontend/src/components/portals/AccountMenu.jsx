import { Dropdown } from 'react-bootstrap'
import { useAuth } from '../../context/AuthContext'
import RoleSwitcher from './RoleSwitcher'

/**
 * Account menu (ui-spec §2 shells: content → account menu). Identity, the
 * role switcher when the user has more than one portal, and sign-out — which
 * is the account menu's job, not the nav's. Sign-out goes through the auth
 * context: the API revokes the session, every tab is told, and login shows
 * the neutral session-ended note (flow 1).
 *
 * @param {object} props
 * @param {string} props.currentBasePath Portal base path for the switcher.
 * @param {string} [props.description] Optional secondary line under the name
 *   in the trigger (e.g. "Administrator").
 * @returns {JSX.Element}
 */
export default function AccountMenu({ currentBasePath, description }) {
  const { user, logout } = useAuth()
  if (!user) return null

  const fullName = [user.firstName, user.lastName].filter(Boolean).join(' ')

  return (
    <Dropdown align="end" className="hg-account-menu">
      <Dropdown.Toggle
        variant="outline-secondary"
        size="sm"
        id="account-menu"
        className="d-flex align-items-center gap-2"
      >
        {user.profileImageUrl ? (
          <img
            src={user.profileImageUrl}
            alt=""
            className="hg-account-avatar rounded-circle"
            data-testid="account-photo"
          />
        ) : (
          <span
            aria-hidden="true"
            className="hg-account-avatar d-inline-flex align-items-center justify-content-center rounded-circle fw-semibold"
          >
            {(user.firstName?.[0] ?? user.email?.[0] ?? '?').toUpperCase()}
          </span>
        )}
        {description ? (
          <span className="hg-admin-account-text">
            <span className="hg-admin-account-name">{fullName || user.email}</span>
            <span className="hg-admin-account-role">{description}</span>
          </span>
        ) : (
          <span className="text-truncate">{fullName || user.email}</span>
        )}
      </Dropdown.Toggle>
      <Dropdown.Menu data-testid="account-menu">
        <Dropdown.Header>
          <span className="d-block fw-semibold">{fullName}</span>
          <span className="d-block small text-body-secondary text-truncate">
            {user.email}
          </span>
        </Dropdown.Header>
        <Dropdown.Divider />
        <RoleSwitcher roles={user.roles} currentBasePath={currentBasePath} />
        <Dropdown.Item
          as="button"
          type="button"
          onClick={() => logout()}
          data-testid="sign-out"
        >
          Sign out
        </Dropdown.Item>
      </Dropdown.Menu>
    </Dropdown>
  )
}
