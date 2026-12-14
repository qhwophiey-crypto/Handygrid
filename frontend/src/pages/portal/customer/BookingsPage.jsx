import PortalPage from '../PortalPage'

/**
 * Bookings — seeded customer dashboard surface (registry entry:
 * `bookings`). The bookings slice owns the content.
 */
export default function BookingsPage() {
  return (
    <PortalPage kicker="Customer dashboard" title="Bookings">
      Your upcoming and past bookings, with messages and actions per job.
    </PortalPage>
  )
}
