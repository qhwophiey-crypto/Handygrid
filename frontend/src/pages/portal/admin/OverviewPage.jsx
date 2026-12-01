import PortalPage from '../PortalPage'

/**
 * Overview — seeded admin console surface (registry entry:
 * `index`). The overview slice owns the content.
 */
export default function OverviewPage() {
  return (
    <PortalPage kicker="Admin console" title="Overview">
      The platform at a glance — sign-ups, jobs and verification backlog.
    </PortalPage>
  )
}
