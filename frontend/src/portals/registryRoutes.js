/**
 * Registry → router children (route map: registries are pure data; this ONE
 * helper owns the mapping so three registries stay pure data). Every entry
 * rides react-router's native `route.lazy`: the page module's default
 * export becomes the Component, the chunk loads on first navigation, and
 * the CURRENT page stays visible until the next one is ready — no splash
 * flash on every nav. The splash pattern stays for the portal shell itself
 * (routes/index.jsx).
 *
 * @param {{ path: string, lazy: () => Promise<{ default: React.ComponentType }> }[]} entries
 *   A portal registry.
 * @returns {object[]} Route children for createBrowserRouter.
 */
export function registryRoutes(entries) {
  return entries.map((entry) => ({
    ...(entry.path === '' ? { index: true } : { path: entry.path }),
    lazy: async () => ({ Component: (await entry.lazy()).default }),
    // Sub-registries (the account area's surfaces) patch in with their
    // parent: same lazy rules, one chunk boundary deeper.
    ...(entry.children ? { children: registryRoutes(entry.children) } : {}),
  }))
}
