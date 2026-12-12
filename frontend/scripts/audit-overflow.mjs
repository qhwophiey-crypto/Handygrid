#!/usr/bin/env node
/**
 * PR #9 layout audit: no horizontal overflow at 375 and 1280 px (assignment
 * DoD: "at 375 px and 1280 px" with nothing cut off). Every public screen,
 * every account surface, the wizard and all three portals.
 *
 * Usage: npm run dev   node scripts/audit-overflow.mjs
 */
import { chromium } from '@playwright/test'

const BASE = 'http://localhost:5173'
const browser = await chromium.launch()

async function signIn(page, identity) {
  await page.goto(`${BASE}/auth/login`)
  await page.getByLabel(/Email or phone number/).fill(identity)
  await page.getByLabel('Password', { exact: true }).fill('Password123!')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL(/\/(app|provider|admin)/)
}

async function check(name, path, identity, width) {
  const context = await browser.newContext({ viewport: { width, height: 900 } })
  const page = await context.newPage()
  if (identity) {
    await signIn(page, identity)
    await page.goto(`${BASE}${path}`)
    if (page.url().includes('/auth/login')) {
      // The documented dev-mode SW race (e2e/account.spec.js header): one
      // recovery sign-in, then the page is deterministic.
      await signIn(page, identity)
      await page.goto(`${BASE}${path}`)
    }
  } else {
    await page.goto(`${BASE}${path}`)
  }
  await page.waitForTimeout(700)
  const overflow = await page.evaluate(() => ({
    docW: document.documentElement.scrollWidth,
    winW: window.innerWidth,
    bodyW: document.body.scrollWidth,
  }))
  const ok = overflow.docW <= overflow.winW && overflow.bodyW <= overflow.winW
  console.log(
    `${name} @${width}: ${ok ? 'OK' : `OVERFLOW doc=${overflow.docW} body=${overflow.bodyW} win=${overflow.winW}`}`,
  )
  await context.close()
}

const screens = [
  ['login', '/auth/login', null],
  ['register', '/auth/register', null],
  ['register-provider', '/auth/register/provider', null],
  ['verify', '/auth/verify?purpose=REGISTRATION&channel=EMAIL', null],
  ['forgot', '/auth/forgot-password', null],
  ['reset', '/auth/reset-password?token=reset-valid-token', null],
  ['status', '/auth/status/suspended', null],
  ['404', '/nowhere', null],
  ['home', '/app', 'demo@handygrid.test'],
  ['account', '/app/account', 'demo@handygrid.test'],
  ['details', '/app/account/details', 'demo@handygrid.test'],
  ['security', '/app/account/security', 'demo@handygrid.test'],
  ['addresses', '/app/account/addresses', 'demo@handygrid.test'],
  ['sessions', '/app/account/sessions', 'demo@handygrid.test'],
  ['notifications', '/app/account/notifications', 'demo@handygrid.test'],
  ['wizard', '/app/profile-setup', 'demo@handygrid.test'],
  ['provider', '/provider', 'provider@handygrid.test'],
  ['admin', '/admin', 'admin@handygrid.test'],
]

for (const [name, path, identity] of screens) {
  await check(name, path, identity, 375)
  await check(name, path, identity, 1280)
}
await browser.close()
console.log('OVERFLOW AUDIT DONE')
