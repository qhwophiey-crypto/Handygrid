import PortalPage from '../PortalPage'

/**
 * Settings — seeded admin console surface (registry entry:
 * `settings`). The settings slice owns the content.
 */
export default function SettingsPage() {
  return (
    <PortalPage kicker="Admin console" title="Settings">
      Platform-wide configuration, cautious by default.
    </PortalPage>
  )
}
