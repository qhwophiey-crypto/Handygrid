import PortalPage from '../PortalPage'

/**
 * Bookings — seeded provider dashboard surface (registry entry:
 * `bookings`). The bookings slice owns the content.
 */
export default function BookingsPage() {
  return (
    <PortalPage kicker="Provider dashboard" title="Bookings">
      Jobs you are hired for. Accept, reschedule and complete them.
    </PortalPage>
  )
}
