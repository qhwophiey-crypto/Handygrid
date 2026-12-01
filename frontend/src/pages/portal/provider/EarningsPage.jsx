import PortalPage from '../PortalPage'

/**
 * Earnings — seeded provider dashboard surface (registry entry:
 * `earnings`). The earnings slice owns the content.
 */
export default function EarningsPage() {
  return (
    <PortalPage kicker="Provider dashboard" title="Earnings">
      What you have made and what is on its way.
    </PortalPage>
  )
}
