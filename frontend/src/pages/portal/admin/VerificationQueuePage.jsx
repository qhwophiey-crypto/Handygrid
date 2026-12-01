import PortalPage from '../PortalPage'

/**
 * Verification queue — seeded admin console surface (registry entry:
 * `verification-queue`). The verification queue slice owns the content.
 */
export default function VerificationqueuePage() {
  return (
    <PortalPage kicker="Admin console" title="Verification queue">
      Provider verification submissions awaiting review.
    </PortalPage>
  )
}
