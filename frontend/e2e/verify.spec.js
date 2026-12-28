import { expect, test } from '@playwright/test'

// PR #5 verification journeys against the mock backend (ADR-005). Dev codes
// (README): `123456` verifies; `000000` simulates an expired code; the demo
// identities ship already-verified (409 dead-end). Successful registration
// verification issues a real session and opens the user's dashboard; an
// unverified login is gated with ACCOUNT_PENDING and resumes verification.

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

test('a fresh account verifies its email and lands in the customer dashboard', async ({
  page,
}) => {
  const email = `journey.${Date.now()}@example.com`
  await registerFreshAccount(page, email)

  // The target is masked - never the raw address in the page.
  await expect(page.getByTestId('verify-target')).not.toContainText(email)

  // One accessible OTP input takes the six digits and auto-submits.
  const input = page.getByLabel('6-digit code')
  await input.click()
  await input.pressSequentially('123456', { delay: 10 })

  // Check draw, then auto sign in straight into the customer home.
  await expect(page.getByTestId('verify-success')).toBeVisible()
  await expect(page).toHaveURL(/\/app$/, { timeout: 10_000 })
  await expect(page.getByRole('heading', { name: 'Discover' })).toBeVisible()

  // The verification session survives a reload (refresh cookie), then the
  // registered password still signs the user back in after sign out.
  await page.reload()
  await expect(page).toHaveURL(/\/app$/)
  await page.getByRole('button', { name: /Journey Test/ }).click()
  await page.getByTestId('sign-out').click()
  await expect(page).toHaveURL(/\/auth\/login/)
  await page.getByLabel(/Email or phone number/).fill(email)
  await page.getByLabel('Password', { exact: true }).fill('serene-kente-gold-9')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/app$/)
})

test('a fresh account can choose SMS verification and lands in the dashboard', async ({
  page,
}) => {
  const email = `journey.sms.${Date.now()}@example.com`
  await registerFreshAccount(page, email)

  await page.getByRole('button', { name: /Text \(SMS\)/ }).click()
  await expect(page.getByText(/New code sent/)).toBeVisible()
  await expect(
    page.getByText(/We'll text the code to the phone number/),
  ).toBeVisible()

  const input = page.getByLabel('6-digit code')
  await input.click()
  await input.pressSequentially('123456', { delay: 10 })

  await expect(page).toHaveURL(/\/app$/, { timeout: 10_000 })
  await expect(page.getByRole('heading', { name: 'Discover' })).toBeVisible()
})

test('an unverified account is gated at login and routed to verification', async ({
  page,
}) => {
  const email = `pending.${Date.now()}@example.com`
  await registerFreshAccount(page, email)

  // Try signing in before verifying: ACCOUNT_PENDING -> the verification gate,
  // with the identifier carried in state (masked on screen) and auto-send.
  await page.goto('/auth/login')
  await page.getByLabel(/Email or phone number/).fill(email)
  await page.getByLabel('Password', { exact: true }).fill('serene-kente-gold-9')
  await page.getByRole('button', { name: 'Sign in' }).click()

  await expect(page).toHaveURL(/\/auth\/verify\?purpose=REGISTRATION&channel=EMAIL$/)
  await expect(page.getByTestId('verify-target')).not.toContainText(email)
  await expect(page.getByRole('button', { name: /Resend code in/ })).toBeDisabled()
})

test('a wrong code clears for the retry with inline copy', async ({ page }) => {
  const email = `wrongcode.${Date.now()}@example.com`
  await registerFreshAccount(page, email)

  const input = page.getByLabel('6-digit code')
  await input.click()
  await input.pressSequentially('111111', { delay: 10 })

  await expect(
    page.getByText('That code is not right. Check it and try again.'),
  ).toBeVisible()
  await expect(page.getByLabel('6-digit code')).toHaveValue('')
})

test('an expired code names the recovery: send a new one', async ({ page }) => {
  const email = `expired.${Date.now()}@example.com`
  await registerFreshAccount(page, email)

  const input = page.getByLabel('6-digit code')
  await input.click()
  await input.pressSequentially('000000', { delay: 10 })

  await expect(page.getByText(/That code expired/)).toBeVisible()
  await expect(page.getByRole('button', { name: /Send a new code/ })).toBeEnabled()

  // Resend arms the server-driven cooldown.
  await page.getByRole('button', { name: /Send a new code/ }).click()
  await expect(page.getByText(/New code sent/)).toBeVisible()
  await expect(page.getByRole('button', { name: /Resend code in 60s/ })).toBeDisabled()
})
