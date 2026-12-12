import PortalPage from '../PortalPage'

/**
 * Favourites — seeded customer dashboard surface (registry entry:
 * `favourites`). The favourites slice owns the content.
 */
export default function FavouritesPage() {
  return (
    <PortalPage kicker="Customer dashboard" title="Favourites">
      The craftspeople you saved, ready to rebook.
    </PortalPage>
  )
}
