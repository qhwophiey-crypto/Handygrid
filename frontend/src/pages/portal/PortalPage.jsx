/**
 * A seeded portal surface. This is the AUTH slice: the shells, nav, guards,
 * banners and menus are real; the page CONTENT belongs to the slice that
 * owns it (route map: registries are append-only so owners append entries
 * and replace these seeds). The surface is a real navigable screen — heading,
 * plain-language one-liner, nothing pretending to be finished work.
 *
 * @param {object} props
 * @param {string} props.kicker The portal label, e.g. 'Provider dashboard'.
 * @param {string} props.title The surface name, e.g. 'Bookings'.
 * @param {string} props.children Body copy: one honest sentence about what
 *   will live here.
 * @returns {JSX.Element}
 */
export default function PortalPage({ kicker, title, children }) {
  return (
    <section className="hg-portal-page" data-testid="portal-page">
      <p
        className="hg-kicker mb-1"
        style={{ color: 'var(--hg-fg-muted)', letterSpacing: '0.08em' }}
      >
        {kicker}
      </p>
      <h1
        className="mb-2"
        style={{
          fontFamily: 'var(--hg-font-display)',
          fontSize: 'var(--hg-text-2xl)',
          letterSpacing: 'var(--hg-tracking-tight)',
        }}
      >
        {title}
      </h1>
      <div className="mb-0" style={{ color: 'var(--hg-fg-muted)', maxWidth: '42rem' }}>
        {children}
      </div>
    </section>
  )
}
