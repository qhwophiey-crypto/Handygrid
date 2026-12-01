import { useAuth } from '../../context/AuthContext'
import PortalShell from './PortalShell'
import VerificationBanner from '../../components/portals/VerificationBanner'
import { portalEntries } from '../../routes/providerRoutes'

/**
 * Provider portal shell — its own lazy chunk (grill Q28). The
 * verification-status banner sits above nav and content (ui-spec shells
 * order), from `providerVerificationStatus` on /users/me; the hand-off to
 * /provider/verification is clean (no document upload here).
 */
export default function ProviderPortalLayout() {
  const { user } = useAuth()
  return (
    <PortalShell
      basePath="/provider"
      portalLabel="Provider dashboard"
      entries={portalEntries}
      banner={<VerificationBanner status={user?.providerVerificationStatus} />}
    />
  )
}
