import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../../../context/AuthContext'
import { fetchAddresses } from '../../../services/accountService'
import ProfileCompleteness from '../../../components/account/ProfileCompleteness'
import PortalPage from '../PortalPage'

/**
 * Discover — the customer home (route map: "home/discovery"; the discovery
 * slice owns the real browsing). PR #8 adds the completeness nudge (flow 7):
 * the wizard is skippable, so the home keeps an honest indicator of what is
 * missing — visible only while something IS missing.
 */
export default function DiscoverPage() {
  const { user } = useAuth()
  const [addresses, setAddresses] = useState([])

  useEffect(() => {
    let alive = true
    fetchAddresses()
      .then((list) => alive && setAddresses(list))
      .catch(() => alive && setAddresses([]))
    return () => {
      alive = false
    }
  }, [])

  if (!user) return null

  return (
    <div className="d-grid gap-4">
      <PortalPage kicker="Customer dashboard" title="Discover">
        Browse trusted craftspeople near you — search and categories land
        with the discovery slice.
      </PortalPage>
      <ProfileCompleteness user={user} addresses={addresses} nudgeTo="/app/profile-setup" />
      <p className="mb-0" style={{ color: 'var(--hg-fg-muted)' }}>
        Or jump straight to <Link to="/app/bookings">your bookings</Link>.
      </p>
    </div>
  )
}
