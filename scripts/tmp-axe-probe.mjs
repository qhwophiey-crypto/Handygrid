import { chromium } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } })
const page = await context.newPage()

async function signIn(id) {
  await page.goto('http://localhost:5173/auth/login')
  await page.getByLabel(/Email or phone number/).fill(id)
  await page.getByLabel('Password', { exact: true }).fill('Password123!')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL(/\/(app|provider|admin)/)
}

let signedInAs = null

const screens = [
  ['/auth/register/provider', null, '.hg-step-indicator'],
  ['/app', 'demo@handygrid.test', '[data-testid="portal-page"]'],
  ['/app/account/details', 'demo@handygrid.test', '[data-testid="account-surface"]'],
  ['/app/account/security', 'demo@handygrid.test', '[data-testid="account-surface"]'],
  ['/app/account/addresses', 'demo@handygrid.test', '[data-testid="account-surface"]'],
  ['/app/account/sessions', 'demo@handygrid.test', '[data-testid="account-surface"]'],
  ['/app/account/notifications', 'demo@handygrid.test', '[data-testid="account-surface"]'],
  ['/app/profile-setup', 'demo@handygrid.test', '[data-testid="wizard-step"]'],
  ['/provider', 'provider@handygrid.test', '[data-testid="portal-page"], .hg-banner'],
  ['/admin', 'admin@handygrid.test', '[data-testid="portal-page"]'],
]

async function signOut() {
  await page.getByRole('button', { name: /Kofi Mensah|Ama Boateng|Admin/ }).click()
  await page.getByTestId('sign-out').click()
  await page.waitForURL(/\/auth\/login/)
}

for (const [path, identity, ready] of screens) {
  if (identity) {
    if (signedInAs && signedInAs !== identity) {
      await signOut()
      signedInAs = null
    }
    if (!signedInAs) {
      await signIn(identity)
      signedInAs = identity
    }
    await page.goto('http://localhost:5173' + path)
  }
  else await page.goto('http://localhost:5173' + path)
  await page.locator(ready).first().waitFor({ timeout: 15000 })
  if (page.url().includes('/auth/login')) { await signIn(identity); await page.goto('http://localhost:5173' + path) }
  const results = await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']).analyze()
  console.log('SCREEN', path)
  for (const v of results.violations) {
    console.log('  ', v.id, v.impact, '-', v.help)
    for (const n of v.nodes.slice(0, 3)) console.log('      target:', JSON.stringify(n.target), 'html:', n.html.slice(0, 90))
  }
  if (!results.violations.length) console.log('   clean')
}
await browser.close()
