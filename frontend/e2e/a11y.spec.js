import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

// PR #9 accessibility audit (assignment §11: "Axe checks on every screen").
// Every public screen, all three portals, every account surface and the
// wizard — at desktop AND mobile viewports (touch-target rules only bind
// below 768 px, so the 375 px project is where they get real). Violations
// found here were fixed in-loop; this spec is the standing bar.

/**
 * @param {import('@playwright/test').Page} page
 * @param {string} name
 */
async function assertAccessible(page, name) {
  const results = await new AxeBuilder({ page })
    // WCAG 2.2 AA is the frozen bar (ui-spec §6): the tagged rules + the
    // best-practice set, minus rules that need a real SR run.
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze()
  const described = results.violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    nodes: violation.nodes.length,
    help: violation.helpUrl,
  }))
  expect(described, `${name}: axe violations`).toEqual([])
}

async function signIn(page, identifier) {
  await page.goto('/auth/login')
  await page.getByLabel(/Email or phone number/).fill(identifier)
  await page.getByLabel('Password', { exact: true }).fill('Password123!')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL(/\/(app|provider|admin)/)
}

const PUBLIC_SCREENS = [
  { name: 'login', path: '/auth/login' },
  { name: 'register (customer)', path: '/auth/register' },
  { name: 'register (provider)', path: '/auth/register/provider' },
  { name: 'verify (OTP)', path: '/auth/verify?purpose=REGISTRATION&channel=EMAIL' },
  { name: 'forgot password', path: '/auth/forgot-password' },
  { name: 'reset password', path: '/auth/reset-password?token=reset-valid-token' },
  { name: 'status (pending)', path: '/auth/status/pending' },
  { name: 'status (deactivated)', path: '/auth/status/deactivated' },
]

// Content-level waits, never just "main": analysing mid-boot (the restore
// splash has neither main nor content) produces phantom violations.
const PUBLIC_READY = {
  login: '#login-identifier',
  'register (customer)': 'form',
  'register (provider)': '.hg-step-indicator',
  // Verify deep-linked without a target renders its own "where do we send
  // it?" card — that IS the honest public state to scan; the OTP boxes
  // arrive only with a target (state, not URL).
  'verify (OTP)': '.hg-login-card',
  'forgot password': 'form',
  'reset password': 'form',
  'status (pending)': 'h1',
  'status (deactivated)': 'h1',
}

for (const screen of PUBLIC_SCREENS) {
  test(`public: ${screen.name}`, async ({ page }) => {
    await page.goto(screen.path)
    await page.locator(PUBLIC_READY[screen.name]).first().waitFor()
    await assertAccessible(page, screen.name)
  })
}

test('public: 404', async ({ page }) => {
  await page.goto('/nowhere-at-all')
  await page.getByTestId('hg-error-404').waitFor()
  await assertAccessible(page, '404')
})

test('customer shell: Discover (home)', async ({ page }) => {
  await signIn(page, 'demo@handygrid.test')
  await page.getByTestId('portal-page').waitFor()
  await assertAccessible(page, 'customer Discover')
})

for (const surface of ['details', 'security', 'addresses', 'sessions', 'notifications']) {
  test(`customer account: ${surface}`, async ({ page }) => {
    await signIn(page, 'demo@handygrid.test')
    await page.goto(`/app/account/${surface}`)
    await page.getByTestId('account-surface').waitFor()
    await assertAccessible(page, `account ${surface}`)
  })
}

test('customer: profile-setup wizard', async ({ page }) => {
  await signIn(page, 'demo@handygrid.test')
  await page.goto('/app/profile-setup')
  await page.getByTestId('wizard-step').waitFor()
  await assertAccessible(page, 'profile-setup wizard')
})

test('provider shell (pending verification banner)', async ({ page }) => {
  await signIn(page, 'provider@handygrid.test')
  await page.getByTestId('portal-page').waitFor()
  await assertAccessible(page, 'provider overview')
})

test('admin shell', async ({ page }) => {
  await signIn(page, 'admin@handygrid.test')
  await page.getByTestId('portal-page').waitFor()
  await assertAccessible(page, 'admin overview')
})

test('elevated shell (SUPER_ADMIN badge)', async ({ page }) => {
  await signIn(page, 'superadmin@handygrid.test')
  await page.getByTestId('portal-page').waitFor()
  await assertAccessible(page, 'super admin overview')
})
