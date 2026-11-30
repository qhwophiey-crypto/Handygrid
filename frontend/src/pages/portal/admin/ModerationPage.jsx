import PortalPage from '../PortalPage'

/**
 * Moderation — seeded admin console surface (registry entry:
 * `moderation`). The moderation slice owns the content.
 */
export default function ModerationPage() {
  return (
    <PortalPage kicker="Admin console" title="Moderation">
      Reports and flagged content, newest first.
    </PortalPage>
  )
}
