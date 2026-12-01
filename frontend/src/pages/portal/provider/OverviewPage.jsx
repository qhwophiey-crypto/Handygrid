import PortalPage from '../PortalPage'

/**
 * Overview — seeded provider dashboard surface (registry entry:
 * `index`). The overview slice owns the content.
 */
export default function OverviewPage() {
  return (
    <PortalPage kicker="Provider dashboard" title="Overview">
      Your dashboard at a glance — requests, jobs and where verification stands.
    </PortalPage>
  )
}
