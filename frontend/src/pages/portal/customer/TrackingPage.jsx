import usePageMeta from '../../../hooks/usePageMeta'
import JourneyBoard from '../../../components/tracking/JourneyBoard'

/**
 * Customer live tracking (registry entry: `tracking`).
 * Consent-based journey view for confirmed and in-progress bookings.
 */
export default function TrackingPage() {
  usePageMeta({
    title: 'Live tracking — HANDY GRID',
    description: 'Follow your provider’s shared journey for active bookings.',
  })

  return <JourneyBoard mode="customer" />
}
