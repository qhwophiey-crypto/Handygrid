import PortalPage from '../PortalPage'

/**
 * Profile — seeded provider dashboard surface (registry entry:
 * `profile`). The profile slice owns the content.
 */
export default function ProfilePage() {
  return (
    <PortalPage kicker="Provider dashboard" title="Profile">
      Your public provider profile — trade, bio and service areas.
    </PortalPage>
  )
}
