import PortalPage from '../PortalPage'

/**
 * Reviews — seeded provider dashboard surface (registry entry:
 * `reviews`). The reviews slice owns the content.
 */
export default function ReviewsPage() {
  return (
    <PortalPage kicker="Provider dashboard" title="Reviews">
      What customers said, and your replies.
    </PortalPage>
  )
}
