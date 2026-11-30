import PortalPage from '../PortalPage'

/**
 * Verification — seeded provider dashboard surface (registry entry:
 * `verification`). The verification slice owns the content.
 */
export default function VerificationPage() {
  return (
    <PortalPage kicker="Provider dashboard" title="Verification">
      Your verification status and what is needed for approval — a clean hand-off; no document upload here.
    </PortalPage>
  )
}
