import { expect, test } from '@playwright/test'

// PR #4 registration journeys, against the dev server with MSW mocks on
// (ADR-005 — honest about the backend being absent). The register mock: 201
// PENDING for fresh emails, 409 EMAIL_TAKEN for known ones, 429 after 3
// failed attempts per email.

test('a customer registers and lands on the verification hand-off', async ({
  page,
}) => {
  await page.goto('/auth/register')

  await page.getByLabel('First name').fill('Abena')
  await page.getByLabel('Last name').fill('Osei')
  await page.getByLabel('Email address').fill(`abena.${Date.now()}@example.com`)
  await page.getByLabel('Phone number').fill('0241234567')

  await page
    .getByLabel('Password', { exact: true })
    .fill('serene-kente-gold-9')
  // The live checklist is present while typing.
  await expect(page.getByText('Use 8 to 64 characters')).toBeVisible()
  await page
    .getByLabel('Confirm password', { exact: true })
    .fill('serene-kente-gold-9')
  await page.getByLabel(/I accept the Terms of Service/).check()

  await page.getByRole('button', { name: 'Create account' }).click()

  // Register never logs in (grill Q5): the next stop is verification.
  await expect(page).toHaveURL(
    /\/auth\/verify\?purpose=REGISTRATION&channel=EMAIL$/,
  )
  // The real verify screen (PR #5), with the target masked on screen.
  await expect(
    page.getByRole('heading', { name: 'Check your email' }),
  ).toBeVisible()
})

test('an empty submit shows inline errors and focuses the first invalid field', async ({
  page,
}) => {
  await page.goto('/auth/register')

  await page.getByRole('button', { name: 'Create account' }).click()

  // No summary box: errors render inline per field, focus moves to the
  // first invalid field.
  await expect(page.locator('.hg-error-summary')).toHaveCount(0)
  await expect(page.locator('#reg-firstName-error')).toHaveText(
    'Enter your first name.',
  )
  await expect(page.getByText('Accept the terms to continue.')).toBeVisible()
  await expect(page.locator('#reg-firstName')).toBeFocused()
})

test('a taken email gets the inline error with the sign-in recovery', async ({
  page,
}) => {
  await page.goto('/auth/register')

  await page.getByLabel('First name').fill('Kofi')
  await page.getByLabel('Last name').fill('Mensah')
  await page.getByLabel('Email address').fill('demo@handygrid.test')
  await page.getByLabel('Phone number').fill('0241234567')
  await page.getByLabel('Password', { exact: true }).fill('serene-kente-gold-9')
  await page.getByLabel('Confirm password', { exact: true }).fill('serene-kente-gold-9')
  await page.getByLabel(/I accept the Terms of Service/).check()

  await page.getByRole('button', { name: 'Create account' }).click()

  // Inline on the email field, plus the sign-in recovery under it.
  await expect(page.locator('#reg-email-error')).toHaveText(
    'This email already has an account.',
  )
  await expect(page.getByRole('link', { name: 'Sign in instead' })).toBeVisible()
})

test('a provider registers through both steps with the gold accent', async ({
  page,
}) => {
  await page.goto('/auth/register/provider')

  // Step 1: the shared account step.
  await page.getByLabel('First name').fill('Ama')
  await page.getByLabel('Last name').fill('Boateng')
  await page.getByLabel('Email address').fill(`ama.${Date.now()}@example.com`)
  await page.getByLabel('Phone number').fill('0201234567')
  await page.getByLabel('Password', { exact: true }).fill('serene-kente-gold-9')
  await page.getByLabel('Confirm password', { exact: true }).fill('serene-kente-gold-9')
  await page.getByLabel(/I accept the Terms of Service/).check()

  await page.getByRole('button', { name: 'Continue' }).click()

  // Step 2: provider basics — the business name appears for BUSINESS only.
  // (The radio's label carries its description too, so match the word only.)
  await page.getByLabel(/Business/).check()
  await expect(page.getByLabel('Business name')).toBeVisible()
  await page.getByLabel('Business name').fill('Accra Woodworks Ltd')
  await page.getByLabel('Display name').fill('Accra Woodworks')
  await page.getByLabel('Headline').fill('Custom furniture, finished in 7 days')
  await page.getByLabel('Years of experience').fill('9')

  await page.getByRole('button', { name: 'Create provider account' }).click()

  await expect(page).toHaveURL(
    /\/auth\/verify\?purpose=REGISTRATION&channel=EMAIL$/,
  )
})
