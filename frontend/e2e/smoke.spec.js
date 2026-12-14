import { expect, test } from '@playwright/test'

// PR #0 smoke. Journeys expand from PR #3 (login, register, OTP, reset,
// protected-route redirect, cross-tab logout). Browsers are not installed in
// every environment: run `npx playwright install` once, then `npm run test:e2e`.

test('foundation showcase renders with brand, sections and theme toggle', async ({
  page,
}) => {
  await page.goto('/dev/foundation')

  await expect(page.getByRole('heading', { name: 'The foundation' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Form primitives' })).toBeVisible()

  // The header theme toggle is keyboard-reachable and announces its state.
  const toggle = page.getByRole('button', { name: /Colour theme:/ })
  await expect(toggle).toBeVisible()

  const themeBefore = await page.evaluate(
    () => document.documentElement.getAttribute('data-bs-theme'),
  )
  await toggle.click()
  const themeAfter = await page.evaluate(
    () => document.documentElement.getAttribute('data-bs-theme'),
  )
  expect(themeAfter).not.toBe(themeBefore)
})
