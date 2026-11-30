import PortalPage from '../PortalPage'

/**
 * Users — seeded admin console surface (registry entry:
 * `users`). The users slice owns the content.
 */
export default function UsersPage() {
  return (
    <PortalPage kicker="Admin console" title="Users">
      Accounts across the platform: roles, statuses, and actions.
    </PortalPage>
  )
}
