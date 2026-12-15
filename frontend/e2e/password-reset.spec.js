import { expect, test } from '@playwright/test'

// PR #6 forgot/reset journeys against the mock backend (ADR-005). Dev tokens
// (README): `reset-valid-token` (bound to demo@handygrid.test, ONE use, the
// reset actually changes that account's password) and `reset-expired-token`;
// every other token is INVALID/USED -> 410.

test('a forgotten password gets the SAME neutral confirmation for any address', async ({
  page,
}) => {
  await page.goto('/auth/login')
  await page.getByRole('link', { name: 'Forgot your password?' }).click()

  // Known address (demo@handygrid.test ships in the mock).
  await page.getByLabel(/Email address/).fill('demo@handygrid.test')
  await page.getByRole('button', { name: 'Send reset link' }).click()
  await expect(page.getByText(/If an account exists for/)).toBeVisible()
  await expect(page.getByTestId('forgot-address')).toHaveText('demo@handygrid.test')

  // An address the mock has never seen: identical copy, no leak.
  await page.getByRole('link', { name: /try again/ }).click()
  await page.getByLabel(/Email address/).fill('stranger@example.com')
  await page.getByRole('button', { name: 'Send reset link' }).click()
  await expect(page.getByText(/If an account exists for/)).toBeVisible()
  await expect(page.getByTestId('forgot-address')).toHaveText('stranger@example.com')
})

test('the emailed link strips its token from the address bar and pins no-referrer', async ({
  page,
}) => {
  await page.goto('/auth/reset-password?token=reset-valid-token')

  // The token never lingers in the URL…
  await expect(page).toHaveURL(/\/auth\/reset-password$/)
  expect(page.url()).not.toContain('token')

  // …and the route pins Referrer-Policy: no-referrer via the document meta
  // for as long as it is mounted.
  await expect
    .poll(() =>
      page
        .locator('meta[name="referrer"]')
        .evaluate((meta) => meta.getAttribute('content')),
    )
    .toBe('no-referrer')

  // Leaving the route restores the document to what it was: the pin is
  // removed in the same commit as the unmount (an eventual state, so poll).
  await page.getByRole('link', { name: 'Back to sign in' }).click()
  await expect(page).toHaveURL(/\/auth\/login$/)
  await expect
    .poll(() => page.locator('meta[name="referrer"]').count())
    .toBe(0)
})

test('a valid token resets the password and signs in with the NEW one', async ({
  page,
}) => {
  // The mock's one-use dev token is bound to demo@handygrid.test.
  await page.goto('/auth/reset-password?token=reset-valid-token')
  await expect(page).toHaveURL(/\/auth\/reset-password$/)

  await page.getByLabel(/New password/).fill('serene-kente-gold-9')
  await expect(page.getByText('Use 8 to 64 characters')).toBeVisible()
  await page.getByRole('button', { name: 'Set new password' }).click()

  // Check draw, then the login gate with the reset note.
  await expect(page.getByTestId('reset-success')).toBeVisible()
  await expect(page).toHaveURL(/\/auth\/login\?reset=1$/, { timeout: 10_000 })
  await expect(
    page.getByText('Your password was reset and other sessions were signed out.'),
  ).toBeVisible()

  // The reset actually changed the password: the old one now fails…
  await page.getByLabel(/Email or phone number/).fill('demo@handygrid.test')
  await page.getByLabel('Password', { exact: true }).fill('Password123!')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(
    page.getByText('We could not verify those details. Check them and try again.'),
  ).toBeVisible()

  // …and the new one signs in.
  await page.getByLabel('Password', { exact: true }).fill('serene-kente-gold-9')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/app$/)
})

test('an expired link names the recovery: request a fresh one', async ({ page }) => {
  await page.goto('/auth/reset-password?token=reset-expired-token')
  await expect(page).toHaveURL(/\/auth\/reset-password$/)

  await page.getByLabel(/New password/).fill('serene-kente-gold-9')
  await page.getByRole('button', { name: 'Set new password' }).click()

  await expect(page.getByText(/This link expired/)).toBeVisible()
  await page.getByRole('link', { name: 'Request a new link' }).click()
  await expect(page).toHaveURL(/\/auth\/forgot-password$/)
})

test('a used or unknown link is the invalid dead-end, not a broken form', async ({
  page,
}) => {
  await page.goto('/auth/reset-password?token=not-a-real-token')

  await page.getByLabel(/New password/).fill('serene-kente-gold-9')
  await page.getByRole('button', { name: 'Set new password' }).click()

  await expect(page.getByText(/invalid or was already used/)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'That link is no good' })).toBeVisible()
  expect(await page.getByLabel(/New password/).count()).toBe(0)
})

test('a direct visit without any link gets the recovery path', async ({ page }) => {
  await page.goto('/auth/reset-password')

  await expect(
    page.getByRole('heading', { name: 'That link is no good' }),
  ).toBeVisible()
  await page.getByRole('link', { name: 'Request a new link' }).click()
  await expect(page).toHaveURL(/\/auth\/forgot-password$/)
})
