import PortalPage from '../PortalPage'

/**
 * Inbox — seeded customer dashboard surface (registry entry:
 * `inbox`). The inbox slice owns the content.
 */
export default function InboxPage() {
  return (
    <PortalPage kicker="Customer dashboard" title="Inbox">
      Conversations with your craftspeople, unread first.
    </PortalPage>
  )
}
