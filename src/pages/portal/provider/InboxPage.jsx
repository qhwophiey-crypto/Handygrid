import PortalPage from '../PortalPage'

/**
 * Inbox — seeded provider dashboard surface (registry entry:
 * `inbox`). The inbox slice owns the content.
 */
export default function InboxPage() {
  return (
    <PortalPage kicker="Provider dashboard" title="Inbox">
      Customer conversations about your jobs.
    </PortalPage>
  )
}
