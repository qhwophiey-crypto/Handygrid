#!/usr/bin/env node
/**
 * PR #9 UI-review evidence: fresh captures of the key screens for the
 * 6-pillar review (docs/frontend/auth-ui-review.md). Public forms, the
 * authed account area and the wizard, at 375 and 1280, light + dark —
 * the same viewports the assignment's DoD names.
 *
 * Usage: npm run dev   node scripts/capture-pr-009.mjs
 */
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const BASE_URL = process.env.BASE_URL || 'http://localhost:5173'
const OUT_DIR = resolve(HERE, '../../docs/frontend/screenshots/pr-009')

const SHOTS = [
  { name: 'login', path: '/auth/login', identity: null, ready: '#login-identifier' },
  { name: 'register', path: '/auth/register', identity: null, ready: 'form' },
  { name: 'verify', path: '/auth/verify?purpose=REGISTRATION&channel=EMAIL', identity: null, ready: '.hg-login-card' },
  { name: 'account-overview', path: '/app/account', identity: 'demo@handygrid.test', ready: '[data-testid="account-surface"]' },
  { name: 'account-addresses', path: '/app/account/addresses', identity: 'demo@handygrid.test', ready: '[data-testid="account-surface"]' },
  { name: 'wizard', path: '/app/profile-setup', identity: 'demo@handygrid.test', ready: '[data-testid="wizard-step"]' },
]

const THEMES = [
  { suffix: '1280-light', width: 1280, height: 800, theme: 'light' },
  { suffix: '375-light', width: 375, height: 812, theme: 'light' },
  { suffix: '1280-dark', width: 1280, height: 800, theme: 'dark' },
]

async function signIn(page, identity) {
  await page.goto(`${BASE_URL}/auth/login`)
  await page.getByLabel(/Email or phone number/).fill(identity)
  await page.getByLabel('Password', { exact: true }).fill('Password123!')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL(/\/app/)
}

mkdirSync(OUT_DIR, { recursive: true })

// Wait for the dev server before signing in (a cold vite start can outrun
// a fixed sleep).
async function waitForServer() {
  for (let i = 0; i < 30; i += 1) {
    try {
      const probe = await chromium.launch()
      const page = await (await probe.newContext()).newPage()
      await page.goto(BASE_URL, { timeout: 3000 })
      await probe.close()
      return
    } catch {
      await new Promise((r) => setTimeout(r, 1000))
    }
  }
  throw new Error('dev server never came up')
}
await waitForServer()

const browser = await chromium.launch()

for (const shot of SHOTS) {
  for (const themeShot of THEMES) {
    const context = await browser.newContext({
      viewport: { width: themeShot.width, height: themeShot.height },
      storageState: {
        cookies: [],
        origins: [
          {
            origin: BASE_URL,
            localStorage: [
              { name: 'handygrid.theme', value: themeShot.theme },
            ],
          },
        ],
      },
    })
    const page = await context.newPage()
    if (shot.identity) {
      await signIn(page, shot.identity)
    }
    await page.goto(`${BASE_URL}${shot.path}`)
    // The documented dev-mode SW race (e2e/account.spec.js header): authed
    // shots recover once. Public shots ARE the login screen — no recovery.
    if (shot.identity && page.url().includes('/auth/login')) {
      await signIn(page, shot.identity)
      await page.goto(`${BASE_URL}${shot.path}`)
    }
    await page.locator(shot.ready).first().waitFor({ timeout: 15000 })
    await page.waitForTimeout(400)
    await page.screenshot({ path: `${OUT_DIR}/${shot.name}-${themeShot.suffix}.png` })
    console.log(`${shot.name}-${themeShot.suffix}: saved`)
    await context.close()
  }
}

await browser.close()
console.log('PR-009 CAPTURES DONE')
