import { expect, test } from '@playwright/test'

// PR #3 login/logout journeys, against the dev server with MSW mocks on
// (ADR-005 — honest about the backend being absent; the same journeys re-run
// against the live API in PR #9). Mock users: see services/mocks/handlers.js.

test('signs in an ACTIVE customer and signs back out', async ({ page }) => {
  await page.goto('/auth/login')

  await page.getByLabel('Email or phone number').fill('demo@handygrid.test')
  await page.getByLabel('Password', { exact: true }).fill('Password123!')
  await page.getByRole('button', { name: 'Sign in' }).click()

  // PR #7: the customer shell is real chrome — the seeded Discover home.
  await expect(page.getByRole('heading', { name: 'Discover' })).toBeVisible()
  await expect(page).toHaveURL(/\/app$/)

  await page.getByRole('button', { name: /Kofi Mensah/ }).click()
  await page.getByRole('button', { name: 'Sign out' }).click()

  // The route guard redirects with returnTo; the neutral note comes from the
  // sessionEnded flag (flow 2) — re-login returns the user to /app.
  await expect(page).toHaveURL(/\/auth\/login\?returnTo=%2Fapp$/)
  await expect(page.getByText('You have been signed out.')).toBeVisible()
})

test('shows the neutral error for wrong credentials', async ({ page }) => {
  await page.goto('/auth/login')

  await page.getByLabel('Email or phone number').fill('demo@handygrid.test')
  await page.getByLabel('Password', { exact: true }).fill('wrong-password')
  await page.getByRole('button', { name: 'Sign in' }).click()

  await expect(
    page.getByText('We could not verify those details. Check them and try again.'),
  ).toBeVisible()
})

test('redirects a signed-out visitor from a protected route to login with returnTo', async ({
  page,
}) => {
  await page.goto('/app')

  await expect(page).toHaveURL(/\/auth\/login\?returnTo=%2Fapp$/)
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
})

test('shows the designed 404 for an unknown page', async ({ page }) => {
  await page.goto('/no-such-page')

  await expect(
    page.getByRole('heading', { name: 'We could not find that page' }),
  ).toBeVisible()
  await expect(page.getByRole('link', { name: 'Go to the home page' })).toBeVisible()
})

test('a logout in one tab signs out the other tabs', async ({ browser }) => {
  // Cross-tab logout works within one browser profile: two tabs share the
  // service worker, BroadcastChannel and storage. (Separate Playwright
  // contexts are isolated partitions — nothing propagates there, same as
  // separate browser profiles in production.)
  const context = await browser.newContext()
  const tabA = await context.newPage()
  const tabB = await context.newPage()

  // Tab A signs in; the session is shared, so tab B can open /app directly.
  await tabA.goto('/auth/login')
  await tabA.getByLabel('Email or phone number').fill('demo@handygrid.test')
  await tabA.getByLabel('Password', { exact: true }).fill('Password123!')
  await tabA.getByRole('button', { name: 'Sign in' }).click()
  await expect(tabA).toHaveURL(/\/app$/)

  await tabB.goto('/app')
  await expect(tabB.getByRole('heading', { name: 'Discover' })).toBeVisible()

  // Tab A signs out; both tabs end up on login with the neutral message.
  await tabA.getByRole('button', { name: /Kofi Mensah/ }).click()
  await tabA.getByRole('button', { name: 'Sign out' }).click()
  await expect(tabA).toHaveURL(/\/auth\/login\?returnTo=%2Fapp$/)

  await expect(tabB).toHaveURL(/\/auth\/login/, { timeout: 10_000 })
  await expect(tabB.getByText('You have been signed out.')).toBeVisible()

  await context.close()
})
