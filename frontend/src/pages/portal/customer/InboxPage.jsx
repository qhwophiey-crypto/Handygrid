import usePageMeta from '../../../hooks/usePageMeta'
import NotificationCenter from '../../../components/notifications/NotificationCenter'

/**
 * Customer notification centre (registry entry: `inbox`).
 * Backed by /api/v1/notifications for the authenticated customer.
 */
export default function InboxPage() {
  usePageMeta({
    title: 'Notifications — HANDY GRID',
    description: 'Booking activity, account alerts, and important messages in one place.',
  })

  return (
    <NotificationCenter
      kicker="Customer dashboard"
      title="Notifications"
      subtitle="Booking confirmations, status changes, and account updates — all in one place."
    />
  )
}
