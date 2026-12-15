import { useAuth } from '../../context/AuthContext'
import ProviderShell from './ProviderShell'
import VerificationBanner from '../../components/portals/VerificationBanner'
import { portalEntries } from '../../routes/providerRoutes'
import '../../styles/provider.css'

/**
 * Provider portal shell — its own lazy chunk (grill Q28).
 * Uses ProviderShell with responsive Desktop (collapsible sidebar),
 * Tablet (navigation rail / collapsible sidebar), and Mobile (hamburger drawer),
 * while preserving the verification-status banner above the content.
 */
export default function ProviderPortalLayout() {
  const { user } = useAuth()
  return (
    <ProviderShell
      basePath="/provider"
      portalLabel="Provider dashboard"
      entries={portalEntries}
      banner={<VerificationBanner status={user?.providerVerificationStatus} />}
    />
  )
}
