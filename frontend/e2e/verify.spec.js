import { expect, test } from '@playwright/test'

// PR #5 verification journeys against the mock backend (ADR-005). Dev codes
// (README): `123456` verifies; `000000` simulates an expired code; the demo
// identities ship already-verified (409 dead-end). Register never logs in
// (grill Q5): verification ends at the sign-in gate.

async function registerFreshAccount(page, email) {
  await page.goto('/auth/register')
  await page.getByLabel('First name').fill('Journey')
  await page.getByLabel('Last name').fill('Test')
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Phone number').fill('0241234567')
  await page.getByLabel('Password', { exact: true }).fill('serene-kente-gold-9')
  await page.getByLabel('Confirm password', { exact: true }).fill('serene-kente-gold-9')
  await page.getByLabel(/I accept the Terms of Service/).check()
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page).toHaveURL(/\/auth\/verify\?purpose=REGISTRATION&channel=EMAIL$/)
}

test('a fresh account verifies its email and signs in with its own password', async ({
  page,
}) => {
  const email = `journey.${Date.now()}@example.com`
  await registerFreshAccount(page, email)

  // The target is masked — never the raw address in the page.
  await expect(page.getByTestId('verify-target')).not.toContainText(email)

  // Paste the dev code straight into the boxes.
  await page.getByRole('textbox').first().click()
  await page
    .getByRole('textbox')
    .first()
    .pressSequentially('123456', { delay: 10 })

  // Check draw, then the purpose redirect: REGISTRATION ends at the gate.
  await expect(page.getByTestId('verify-success')).toBeVisible()
  await expect(page).toHaveURL(/\/auth\/login\?verified=1$/)
  await expect(page.getByText('Your email is verified. Sign in to continue.')).toBeVisible()

  // The registered password signs the now-ACTIVE account in.
  await page.getByLabel(/Email or phone number/).fill(email)
  await page.getByLabel('Password', { exact: true }).fill('serene-kente-gold-9')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/app$/)
})

test('an unverified account is gated at login and routed to verification', async ({
  page,
}) => {
  const email = `pending.${Date.now()}@example.com`
  await registerFreshAccount(page, email)

  // Try signing in before verifying: PENDING -> the verification gate, with
  // the identifier carried in state (masked on screen).
  await page.goto('/auth/login')
  await page.getByLabel(/Email or phone number/).fill(email)
  await page.getByLabel('Password', { exact: true }).fill('serene-kente-gold-9')
  await page.getByRole('button', { name: 'Sign in' }).click()

  await expect(page).toHaveURL(/\/auth\/verify\?purpose=REGISTRATION&channel=EMAIL$/)
  await expect(page.getByTestId('verify-target')).not.toContainText(email)
})

test('a wrong code shakes and clears for the retry', async ({ page }) => {
  const email = `wrongcode.${Date.now()}@example.com`
  await registerFreshAccount(page, email)

  await page
    .getByRole('textbox')
    .first()
    .pressSequentially('111111', { delay: 10 })

  await expect(page.getByText('That code is not right. Check and try again.')).toBeVisible()
  await expect(page.getByRole('textbox').first()).toHaveValue('')
})

test('an expired code names the recovery: send a new one', async ({ page }) => {
  const email = `expired.${Date.now()}@example.com`
  await registerFreshAccount(page, email)

  await page
    .getByRole('textbox')
    .first()
    .pressSequentially('000000', { delay: 10 })

  await expect(page.getByText(/That code expired/)).toBeVisible()
  await expect(page.getByRole('button', { name: /Send a new code/ })).toBeEnabled()

  // Resend arms the server-driven cooldown.
  await page.getByRole('button', { name: /Send a new code/ }).click()
  await expect(page.getByText(/New code sent/)).toBeVisible()
  await expect(page.getByRole('button', { name: /Resend code in 60s/ })).toBeDisabled()
})
