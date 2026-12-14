import { expect, test } from '@playwright/test'

// PR #9 hardening journeys (assignment §11): keyboard-only operation,
// a no-console-errors smoke walk, and prefers-reduced-motion calm
// alternatives. These complement the axe sweep (a11y.spec.js) at the
// interaction level: axe checks structure, these check behaviour.

test('keyboard-only: sign in, reach the shell, sign out', async ({ page }) => {
  await page.goto('/auth/login')

  // The form mounts (no autofocus on purpose — errors focus fields, mount
  // does not steal focus), so the FIRST Tab lands on the skip link. Enter
  // follows it; #main is programmatically focusable (tabindex=-1).
  const identifier = page.getByLabel(/Email or phone number/)
  await expect(identifier).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#main')).toBeFocused()

  // One Tab from the focused main enters the form: the identifier is first.
  await page.keyboard.press('Tab')
  await expect(identifier).toBeFocused()
  await page.keyboard.type('demo@handygrid.test')
  await page.keyboard.press('Tab')
  const password = page.getByLabel('Password', { exact: true })
  await expect(password).toBeFocused()
  await page.keyboard.type('Password123!')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab') // the show/hide toggle
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeFocused()

  // Focus is visible wherever it lands (ui-spec §6).
  for (const locator of [identifier, password]) {
    await locator.focus()
    const outline = await locator.evaluate((el) => {
      const styles = getComputedStyle(el)
      return `${styles.outlineWidth} ${styles.outlineStyle} ${styles.outlineColor}`
    })
    expect(outline).not.toMatch(/^0\s+none/)
  }

  // Enter submits from the password field.
  await password.press('Enter')
  await page.waitForURL(/\/app$/)
  await expect(page.getByTestId('portal-page')).toBeVisible()

  // The account menu opens and signs out with the keyboard.
  await page.getByRole('button', { name: /Kofi Mensah/ }).focus()
  await page.keyboard.press('Enter')
  const signOut = page.getByTestId('sign-out')
  await expect(signOut).toBeVisible()
  await signOut.focus()
  await signOut.press('Enter')
  await page.waitForURL(/\/auth\/login/)
  // The neutral session-ended note is a polite status, not an alert
  // (nothing went wrong — ui-spec §3 severity rules).
  await expect(page.getByRole('status')).toContainText(/You have been signed out/i)
})

test('reduced motion: animations collapse to calm alternatives', async ({
  browser,
}) => {
  // The frozen bar is "calm alternatives, not merely off": the global
  // reduce block drops durations to 0.01ms — state changes stay, movement
  // does not.
  const context = await browser.newContext({ reducedMotion: 'reduce' })
  const page = await context.newPage()
  await page.goto('/auth/login')
  await page.locator('#login-identifier').waitFor()

  const animated = await page.evaluate(() => {
    // Every element with a declared animation, with its computed duration.
    return [...document.querySelectorAll('body *')]
      .map((el) => ({
        name: getComputedStyle(el).animationName,
        duration: getComputedStyle(el).animationDuration,
      }))
      .filter((entry) => entry.name !== 'none')
  })
  expect(animated.length).toBeGreaterThan(0)
  for (const entry of animated) {
    // 0.01ms collapses to "0.001s"/"1e-3s"-style computed values; every
    // motion collapses, nothing animates for real.
    expect(parseFloat(entry.duration)).toBeLessThanOrEqual(0.05)
  }

  await context.close()
})

/**
 * No-console-errors smoke walk (DoD: "no console errors in the smoke run").
 * App-level JS errors (pageerror + console.error) fail the run; the
 * browser's "Failed to load resource" STATUS lines are excluded on purpose —
 * our mock API answers 401/429/410 by design (restore probes, wrong codes,
 * rate limits), and those HTTP statuses are protocol, not bugs.
 */
test('no console errors across the main journeys', async ({ page }) => {
  const problems = []
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().includes('Failed to load resource')) {
      problems.push(`console: ${message.text()}`)
    }
  })

  // Public screens.
  for (const path of [
    '/auth/login',
    '/auth/register',
    '/auth/register/provider',
    '/auth/forgot-password',
    '/auth/reset-password?token=reset-valid-token',
  ]) {
    await page.goto(path)
    await page.waitForLoadState('networkidle')
  }

  // The authed shell + account surfaces.
  await page.goto('/auth/login')
  await page.getByLabel(/Email or phone number/).fill('demo@handygrid.test')
  await page.getByLabel('Password', { exact: true }).fill('Password123!')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL(/\/app$/)
  for (const path of [
    '/app',
    '/app/account',
    '/app/account/details',
    '/app/account/security',
    '/app/account/addresses',
    '/app/account/sessions',
    '/app/account/notifications',
    '/app/profile-setup',
  ]) {
    await page.goto(path)
    await page.waitForLoadState('networkidle')
  }

  // The other portals.
  await page.getByRole('button', { name: /Kofi Mensah/ }).click()
  await page.getByTestId('sign-out').click()
  await page.waitForURL(/\/auth\/login/)
  // Multi-role identities land in their LAST-USED portal (the role switcher's
  // memory — correct product behavior), so the walk goes to each portal's
  // path explicitly; the guards let the right roles in and the wrong out.
  const portals = [
    ['provider@handygrid.test', '/provider'],
    ['admin@handygrid.test', '/admin'],
  ]
  for (const [identity, portal] of portals) {
    await page.getByLabel(/Email or phone number/).fill(identity)
    await page.getByLabel('Password', { exact: true }).fill('Password123!')
    await page.getByRole('button', { name: 'Sign in' }).click()
    await page.waitForURL(/\/(app|provider|admin)/)
    await page.goto(portal)
    await page.getByTestId('portal-page').waitFor()
    await page.waitForLoadState('networkidle')
    const trigger =
      identity === 'admin@handygrid.test'
        ? page.getByRole('button', { name: /Kwabena Asante/ })
        : page.getByRole('button', { name: /Ama Boateng/ })
    await trigger.click()
    await page.getByTestId('sign-out').click()
    await page.waitForURL(/\/auth\/login/)
  }

  expect(problems, 'console/page errors during the smoke walk').toEqual([])
})
