import usePageMeta from '../../../hooks/usePageMeta'
import JourneyBoard from '../../../components/tracking/JourneyBoard'

/**
 * Provider journey tracking console (registry entry: `tracking`).
 * Lets the provider start/stop consent-based location sharing and send GPS points.
 */
export default function TrackingPage() {
  usePageMeta({
    title: 'Journey tracking — HANDY GRID',
    description: 'Share your live journey with customers on active bookings.',
  })

  return <JourneyBoard mode="provider" />
}
