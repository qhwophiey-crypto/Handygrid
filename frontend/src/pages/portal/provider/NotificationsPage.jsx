import usePageMeta from '../../../hooks/usePageMeta'
import NotificationCenter from '../../../components/notifications/NotificationCenter'

/**
 * Provider notification centre (registry entry: `notifications`).
 * Backed by /api/v1/notifications for the authenticated provider.
 */
export default function NotificationsPage() {
  usePageMeta({
    title: 'Provider notifications — HANDY GRID',
    description: 'New booking requests, job updates, and account alerts.',
  })

  return (
    <NotificationCenter
      kicker="Provider console"
      title="Notifications"
      subtitle="New requests, job status changes, and account alerts as they happen."
    />
  )
}
