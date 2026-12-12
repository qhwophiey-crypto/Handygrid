import { expect, test } from '@playwright/test'

// PR #8 account-area journeys against the mock backend (ADR-005). Seeded
// identities: demo@handygrid.test (one default address, photo absent — the
// completeness journeys), provider@handygrid.test (no addresses — the real
// empty state). Password everywhere: Password123!. Dev OTP code: 123456.

async function signIn(page, identifier) {
  await page.goto('/auth/login')
  await page.getByLabel(/Email or phone number/).fill(identifier)
  await page.getByLabel('Password', { exact: true }).fill('Password123!')
  await page.getByRole('button', { name: 'Sign in' }).click()
}

/**
 * A hard reload right after sign-in can bounce to login ONCE in dev: the
 * MSW service worker may not control the fresh document before the boot
 * restore's first requests race through to the (absent) proxy backend.
 * User navigation (links) never reloads, so journeys click through; the
 * deep-link and reload journeys — where the hard load IS the point —
 * recover with one documented re-sign-in instead of flaking.
 */
async function openFresh(page, path, identifier) {
  await page.goto(path)
  if (page.url().includes('/auth/login')) {
    await signIn(page, identifier)
    await page.goto(path)
  }
}

/** Navigate like a user: the account area from the portal nav, then a surface. */
async function openAccount(page, surface) {
  await page.getByRole('navigation', { name: 'Customer dashboard navigation' })
    .getByRole('link', { name: 'Account', exact: true }).click()
  await page.waitForURL(/\/app\/account$/)
  await page.getByRole('navigation', { name: 'Account surfaces navigation' })
    .getByRole('link', { name: surface }).click()
}

test('the customer home nudges honestly and the wizard is skippable', async ({
  page,
}) => {
  await signIn(page, 'demo@handygrid.test')
  await expect(page).toHaveURL(/\/app$/)

  // demo@: names done + default address done; photo + verified phone missing.
  const nudge = page.getByTestId('profile-completeness')
  await expect(nudge).toBeVisible()
  await expect(nudge.getByText('2/4')).toBeVisible()

  await nudge.getByRole('link', { name: /Finish your profile/ }).click()
  await expect(page).toHaveURL(/\/app\/profile-setup$/)
  await expect(
    page.getByRole('heading', { name: 'Set up your profile' }),
  ).toBeVisible()

  await page.getByTestId('wizard-skip').click()
  await expect(page).toHaveURL(/\/app$/)
})

test('the wizard uploads a real photo through the crop and back to home', async ({
  page,
}) => {
  await signIn(page, 'demo@handygrid.test')

  // User navigation via the completeness nudge (no reload: the SW race in
  // the header comment cannot bite an in-app navigation).
  await page.getByTestId('profile-completeness')
    .getByRole('link', { name: /Finish your profile/ }).click()
  await expect(page.getByRole('heading', { name: 'Add a photo' })).toBeVisible()

  await page.getByRole('button', { name: 'Choose a photo' }).click()

  // A real PNG (multipart is the browser's own FormData/File — the unit
  // suites can't walk this path, this journey can).
  await page.locator('#photo-file').setInputFiles({
    name: 'photo.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    ),
  })
  await page.getByTestId('save-photo').click()

  // The avatar (account menu) now renders the uploaded photo URL.
  await expect(page.getByRole('button', { name: /Kofi Mensah/ })).toBeVisible()
  await page.getByRole('button', { name: /Kofi Mensah/ }).click()
  await expect(page.getByTestId('account-photo')).toBeVisible()
})

test('the account surfaces deep-link and the sub-nav marks the current one', async ({
  page,
}) => {
  await signIn(page, 'demo@handygrid.test')

  // The hard deep link is the journey (fog-of-war discovery at boot).
  await openFresh(page, '/app/account/addresses', 'demo@handygrid.test')
  await expect(page.getByTestId('address-list').locator('.list-group-item')).toHaveCount(1)

  const subNav = page.getByRole('navigation', { name: 'Account surfaces navigation' })
  await expect(subNav.getByRole('link', { name: 'Addresses' })).toHaveAttribute(
    'aria-current',
    'page',
  )

  // The wizard route is real but never in the nav (registry nav: null).
  await expect(subNav.getByRole('link', { name: 'Profile setup' })).toHaveCount(0)
})

test('an email change confirms with the OTP and follows the account', async ({
  page,
}) => {
  await signIn(page, 'demo@handygrid.test')

  await openAccount(page, 'Details')
  const emailCard = page.locator('.card', { hasText: 'Email address' })
  await emailCard.getByLabel(/New email address/).fill('kofi.new@handygrid.test')
  await emailCard.getByRole('button', { name: 'Send code' }).click()

  // The masked target shows where the code went.
  await expect(page.getByText(/ko•+@handygrid\.test/)).toBeVisible()

  // Dev code 123456, typed into the OTP boxes (auto-advance drives it).
  const code = '123456'
  for (let i = 0; i < code.length; i += 1) {
    await page.getByTestId(`otp-box-${i}`).fill(code[i])
  }
  await expect(page.getByTestId('identifier-changed')).toHaveText(
    'New email confirmed. You are all set.',
  )

  // The account menu carries the new identity (the details surface shows it
  // too — scope to the menu).
  await page.getByRole('button', { name: /Kofi Mensah/ }).click()
  await expect(
    page.getByTestId('account-menu').getByText('kofi.new@handygrid.test'),
  ).toBeVisible()

  // And the next boot restores it (the session identity moved).
  await openFresh(page, '/app/account/details', 'kofi.new@handygrid.test')
  await expect(page.getByRole('heading', { name: 'Profile photo' })).toBeVisible()
  const emailCardAfter = page.locator('.card', { hasText: 'Email address' })
  await expect(
    emailCardAfter.getByText('Currently').getByRole('strong'),
  ).toHaveText('kofi.new@handygrid.test')
})

test('a password change takes effect on the next sign-in', async ({ page }) => {
  await signIn(page, 'demo@handygrid.test')

  await openAccount(page, 'Security')

  // Wrong current password names the field.
  await page.getByLabel('Current password', { exact: true }).fill('WrongPass1!')
  await page.getByLabel('New password', { exact: true }).fill('NewPass123!')
  await page.getByRole('button', { name: 'Change password' }).click()
  await expect(page.getByText('That password is not right.')).toBeVisible()

  await page.getByLabel('Current password', { exact: true }).fill('Password123!')
  await page.getByRole('button', { name: 'Change password' }).click()
  await expect(page.getByText('Password changed. Use it next time you sign in.')).toBeVisible()

  await page.getByRole('button', { name: /Kofi Mensah/ }).click()
  await page.getByTestId('sign-out').click()
  await expect(page).toHaveURL(/\/auth\/login/)

  await page.getByLabel(/Email or phone number/).fill('demo@handygrid.test')
  await page.getByLabel('Password', { exact: true }).fill('Password123!')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByText(/could not verify those details/i)).toBeVisible()

  await page.getByLabel('Password', { exact: true }).fill('NewPass123!')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/app$/)
})

test('addresses: empty state, region/city from the API, one default', async ({
  page,
}) => {
  await signIn(page, 'provider@handygrid.test')

  await openAccount(page, 'Addresses')
  await expect(page.getByTestId('addresses-empty')).toBeVisible()
  await expect(
    page.getByText(/No addresses yet/i),
  ).toBeVisible()

  await page.getByRole('button', { name: 'Add your first address' }).click()

  // The selects are the API's lists (A-8) — never hard-coded.
  const regionSelect = page.locator('#address-region')
  await expect(regionSelect.locator('option', { hasText: 'Greater Accra' })).toHaveCount(1)
  await regionSelect.selectOption('Greater Accra')

  const citySelect = page.locator('#address-city')
  await expect(citySelect.locator('option', { hasText: 'Tema' })).toHaveCount(1)
  await citySelect.selectOption('Tema')

  await page.getByLabel('Name this address').fill('Work')
  await page.getByLabel('Who to ask for').fill('Ama Boateng')
  await page.getByLabel('Phone for updates').fill('020 876 5432')
  await page.getByLabel('Street and number').fill('8 Market Street')

  await page.getByRole('button', { name: 'Add address' }).click()

  await expect(page.getByTestId('address-list').locator('.list-group-item')).toHaveCount(1)
  await expect(page.getByTestId('default-badge')).toBeVisible()
  await expect(page.getByText(/Tema, Greater Accra/)).toBeVisible()
  await expect(page.getByText('+233208765432')).toBeVisible()
})

test('sessions: this device is marked, others sign out', async ({ page }) => {
  await signIn(page, 'demo@handygrid.test')

  await openAccount(page, 'Sessions')
  await expect(page.getByTestId('session-list').locator('.list-group-item')).toHaveCount(3)
  await expect(page.getByTestId('current-session')).toHaveText('this device')

  await page.getByRole('button', { name: 'Sign out', exact: true }).first().click()
  await expect(page.getByTestId('session-list').locator('.list-group-item')).toHaveCount(2)

  await page.getByTestId('revoke-others').click()
  await expect(page.getByTestId('session-list').locator('.list-group-item')).toHaveCount(1)
  await expect(page.getByTestId('current-session')).toBeVisible()
})

test('notification preferences persist through a reload', async ({ page }) => {
  await signIn(page, 'demo@handygrid.test')

  await openAccount(page, 'Notifications')
  const marketing = page.locator('#pref-emailMarketing')
  await expect(marketing).not.toBeChecked()

  await marketing.click()
  await expect(page.getByText('Preferences saved.')).toBeVisible()

  // Persistence through a reload IS the journey: recover from the documented
  // dev-mode SW race if it bounces.
  await openFresh(page, '/app/account/notifications', 'demo@handygrid.test')
  await expect(page.locator('#pref-emailMarketing')).toBeChecked()
})

test('deactivation needs the password and lands on the status screen', async ({
  page,
}) => {
  await signIn(page, 'demo@handygrid.test')

  await openAccount(page, 'Security')

  await page
    .getByLabel('Confirm with your password', { exact: true })
    .fill('WrongPass1!')
  await page.getByTestId('deactivate-confirm').click()
  await expect(page.getByText('That password is not right.')).toBeVisible()

  await page
    .getByLabel('Confirm with your password', { exact: true })
    .fill('Password123!')
  await page.getByTestId('deactivate-confirm').click()

  // Flow 1: the designed DEACTIVATED screen, session ended.
  await expect(page).toHaveURL(/\/auth\/status\/deactivated$/)
  await expect(
    page.getByRole('heading', { name: 'This account is switched off' }),
  ).toBeVisible()
  await expect(page.getByText(/account was deactivated/i)).toBeVisible()
})
