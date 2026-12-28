import { expect, test } from '@playwright/test'

// PR #7 role-shells journeys against the mock backend (ADR-005). Seeded
// identities: demo@handygrid.test (CUSTOMER), provider@handygrid.test
// (CUSTOMER + PROVIDER, verification PENDING), admin@handygrid.test (ADMIN)
// — all Password123!.

async function signIn(page, identifier) {
  await page.goto('/auth/login')
  await page.getByLabel(/Email or phone number/).fill(identifier)
  await page.getByLabel('Password', { exact: true }).fill('Password123!')
  await page.getByRole('button', { name: 'Sign in' }).click()
}

test('a customer lands in their shell and navigates by registry', async ({
  page,
}) => {
  await signIn(page, 'demo@handygrid.test')

  // Role home (grill Q7: default CUSTOMER) + the shell is real chrome.
  await expect(page).toHaveURL(/\/app$/)
  const nav = page.getByRole('navigation', { name: 'Customer dashboard navigation' })
  await expect(nav).toBeVisible()

  // The seeded condensed list, in registry order.
  await expect(nav.getByRole('link')).toHaveText([
    'Discover',
    'Bookings',
    'Inbox',
    'Favourites',
    'Account',
  ])

  // Nav is registry-driven: Bookings is a real navigable page.
  await nav.getByRole('link', { name: 'Bookings' }).click()
  await expect(page).toHaveURL(/\/app\/bookings$/)
  await expect(page.getByRole('heading', { name: 'Bookings' })).toBeVisible()

  // The current screen is announced, not just coloured (aria-current).
  await expect(nav.getByRole('link', { name: 'Bookings' })).toHaveAttribute(
    'aria-current',
    'page',
  )
})

test('deep links work cold: the registry patches in at boot', async ({ page }) => {
  await signIn(page, 'demo@handygrid.test')
  await expect(page).toHaveURL(/\/app$/)

  // Full reload straight at a portal child URL: boot restore + fog-of-war
  // discovery must both run before the shell renders the page.
  await page.goto('/app/favourites')
  await expect(page).toHaveURL(/\/app\/favourites$/)
  await expect(page.getByRole('heading', { name: 'Favourites' })).toBeVisible()
})

test('the account menu shows the identity and signs out', async ({ page }) => {
  await signIn(page, 'demo@handygrid.test')
  await expect(page).toHaveURL(/\/app$/)

  await page.getByRole('button', { name: /Kofi Mensah/ }).click()
  await expect(page.getByTestId('account-menu')).toBeVisible()
  await expect(page.getByText('demo@handygrid.test')).toBeVisible()

  await page.getByTestId('sign-out').click()

  // Flow 1: sign-out → neutral session-ended message at the login gate.
  await expect(page).toHaveURL(/\/auth\/login/)
  await expect(page.getByText('You have been signed out.')).toBeVisible()
})

test('a dual-role user switches portals from the account menu', async ({
  page,
}) => {
  await signIn(page, 'provider@handygrid.test')

  // Priority home first (grill Q7: default CUSTOMER)…
  await expect(page).toHaveURL(/\/app$/)

  // …then the switcher offers the provider dashboard.
  await page.getByRole('button', { name: /Ama Boateng/ }).click()
  await page.getByTestId('switch-to-provider').click()

  await expect(page).toHaveURL(/\/provider$/)
  await expect(
    page.getByRole('navigation', { name: 'Provider dashboard navigation' }),
  ).toBeVisible()

  // The provider shell shows the verification banner (route map): status
  // named, next action linked, no document upload here.
  await expect(page.getByText(/Verification pending/i)).toBeVisible()
  await expect(page.getByRole('link', { name: 'See what is needed' })).toHaveAttribute(
    'href',
    '/provider/verification',
  )

  // Reload keeps the shell + banner: boot restore runs through the portal.
  await page.reload()
  await expect(page.getByText(/Verification pending/i)).toBeVisible()

  // The banner's link is the clean hand-off to the verification surface.
  await page.getByRole('link', { name: 'See what is needed' }).click()
  await expect(page).toHaveURL(/\/provider\/verification$/)
  await expect(
    page.getByRole('heading', { name: 'Verification' }),
  ).toBeVisible()
})

test('admins get their console', async ({ page }) => {
  await signIn(page, 'admin@handygrid.test')
  await expect(page).toHaveURL(/\/admin$/)
  await expect(
    page.getByRole('navigation', { name: 'Admin console navigation' }),
  ).toBeVisible()

  // The admin nav is registry-driven too.
  await page
    .getByRole('navigation', { name: 'Admin console navigation' })
    .getByRole('link', { name: 'Verification queue' })
    .click()
  await expect(page).toHaveURL(/\/admin\/verification$/)
})

test('a dual-role user returns to their last used portal on the next sign in', async ({
  page,
}) => {
  await signIn(page, 'provider@handygrid.test')
  await expect(page).toHaveURL(/\/app$/)

  await page.getByRole('button', { name: /Ama Boateng/ }).click()
  await page.getByTestId('switch-to-provider').click()
  await expect(page).toHaveURL(/\/provider$/)

  await page.getByRole('button', { name: /Ama Boateng/ }).click()
  await page.getByTestId('sign-out').click()
  await expect(page).toHaveURL(/\/auth\/login/)

  // No Customer/Provider selector on sign in: the remembered device portal
  // decides where this returning dual-role user lands.
  await expect(page.getByRole('button', { name: 'Provider' })).toHaveCount(0)
  await page.getByLabel(/Email or phone number/).fill('provider@handygrid.test')
  await page.getByLabel('Password', { exact: true }).fill('Password123!')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/provider$/)
})

test('a customer hitting the admin shell gets the designed 403', async ({
  page,
}) => {
  await signIn(page, 'demo@handygrid.test')
  await expect(page).toHaveURL(/\/app$/)

  await page.goto('/admin')

  await expect(
    page.getByRole('heading', { name: 'You do not have access to that area' }),
  ).toBeVisible()
  await expect(page.getByRole('link', { name: 'Go to the home page' })).toBeVisible()
})

test('a customer session never loads admin chunks', async ({ page }) => {
  const loadedScripts = new Set()
  page.on('response', (response) => {
    if (response.request().resourceType() === 'script') {
      loadedScripts.add(response.url())
    }
  })

  await signIn(page, 'demo@handygrid.test')
  await expect(page).toHaveURL(/\/app$/)

  // Walk the customer portal (shell + every page chunk).
  for (const link of ['Bookings', 'Inbox', 'Favourites', 'Account']) {
    await page.getByRole('link', { name: link, exact: true }).click()
    await expect(page).toHaveURL(new RegExp(`/app/${link.toLowerCase()}`))
  }

  // Grill Q28: customers never download provider or admin code. Match the
  // portal modules themselves (shells, registries, pages) — not the word
  // "provider" anywhere (RegisterProvider is a legitimately eager auth page).
  const isProviderOrAdminModule = (url) =>
    /\/portal\/(provider|admin)\/|\/routes\/(provider|admin)Routes|\/(Provider|Admin)PortalLayout/.test(url)
  expect([...loadedScripts].filter(isProviderOrAdminModule)).toEqual([])
})
