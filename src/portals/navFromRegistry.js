/**
 * Registry helpers (route map: the append-only contract). Other developers
 * add pages by APPENDING entries to a portal registry — never by editing a
 * shared layout. These helpers keep the registry the single source:
 * navigation order, nav link targets, and route children all derive from it.
 *
 * Entry shape (frozen in PR #0):
 *   { path: 'bookings', nav: { label: 'Bookings', order: 20 },
 *     lazy: () => import('../pages/portal/customer/BookingsPage') }
 *
 * An empty `path` is the portal's index (its home screen).
 */

/**
 * Entries in nav order (order ascending; ties by label so registries stay
 * deterministic even if two entries share an order by mistake).
 *
 * An entry may also carry `children` (a sub-registry the page's slice owns —
 * its layout renders a sub-nav from it) or `nav: null` (a real route that is
 * never in the nav: wizards, one-time flows). "Nav seeds only the
 * assignment's condensed list" (route map) — routes beyond it append with
 * nav: null.
 *
 * @param {{ path: string, nav?: { label: string, order: number } | null, children?: unknown[] }[]} entries
 * @returns {same[]} A new, sorted array of nav-bearing entries — the
 *   registry itself is never mutated (append-only files stay in file order).
 */
export function navFromRegistry(entries) {
  return entries
    .filter((entry) => entry.nav)
    .sort(
    (a, b) =>
      (a.nav?.order ?? Number.MAX_SAFE_INTEGER) -
        (b.nav?.order ?? Number.MAX_SAFE_INTEGER) || String(a.nav?.label ?? a.path).localeCompare(String(b.nav?.label ?? b.path)),
  )
}

/**
 * Nav link target for an entry: the portal home for an index entry, the
 * joined path otherwise.
 *
 * @param {string} basePath Portal base path, e.g. '/app'.
 * @param {string} path Entry path ('' for the index).
 * @returns {string}
 */
export function navTarget(basePath, path) {
  return path ? `${basePath}/${path}` : basePath
}
