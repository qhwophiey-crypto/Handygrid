import PortalPage from '../PortalPage'

/**
 * Services — seeded provider dashboard surface (registry entry:
 * `services`). The services slice owns the content.
 */
export default function ServicesPage() {
  return (
    <PortalPage kicker="Provider dashboard" title="Services">
      What customers can book from you, priced and described.
    </PortalPage>
  )
}
