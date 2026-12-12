#!/usr/bin/env node
/**
 * PR #8 evidence: the account area is AUTHED, so this capture signs in
 * first (dev server + MSW, ADR-005), walks the account surfaces + the
 * profile-setup wizard, screenshots them at 375/1280 in light and dark,
 * and asserts the account chrome's computed styles against the token
 * contract (sub-nav active pill = primary green, completeness bar =
 * primary, default-address badge = kente gold) in both themes.
 *
 * Usage: npm run dev (port 5173)   node scripts/capture-pr-008.mjs
 */
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const BASE_URL = process.env.BASE_URL || 'http://localhost:5173'
const OUT_DIR = resolve(HERE, '../../docs/frontend/screenshots/pr-008')

// The surfaces that carry the slice's own chrome (the wizard + the account
// layout with its sub-nav, the default badge, the completeness bar).
const SHOTS = [
  { name: 'account-overview', path: '/app/account', shot: 'account-overview' },
  { name: 'account-details', path: '/app/account/details', shot: 'account-details' },
  { name: 'account-addresses', path: '/app/account/addresses', shot: 'account-addresses' },
  { name: 'wizard', path: '/app/profile-setup', shot: 'wizard' },
]

const THEMES = [
  { name: '1280-light', width: 1280, height: 800, theme: 'light' },
  { name: '1280-dark', width: 1280, height: 800, theme: 'dark' },
  { name: '375-light', width: 375, height: 812, theme: 'light' },
  { name: '375-dark', width: 375, height: 812, theme: 'dark' },
]

const TOKENS = {
  light: {
    primary: 'oklch(0.45 0.115 155)', // --hg-primary (green-600)
    gold: 'oklch(0.53 0.12 70)', // --hg-gold-700
  },
  dark: {
    primary: 'oklch(0.77 0.14 155)', // --hg-primary (green-400)
    gold: 'oklch(0.53 0.12 70)',
  },
}

let failures = 0
const fail = (msg) => {
  failures += 1
  console.error(`  FAIL ${msg}`)
}

async function signIn(page, email) {
  await page.goto(`${BASE_URL}/auth/login`)
  await page.getByLabel(/Email or phone number/).fill(email)
  await page.getByLabel('Password', { exact: true }).fill('Password123!')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL(/\/app/)
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true })
  const browser = await chromium.launch()

  for (const shot of SHOTS) {
    for (const themeShot of THEMES) {
      const context = await browser.newContext({
        viewport: { width: themeShot.width, height: themeShot.height },
        storageState: {
          cookies: [],
          origins: [
            { origin: BASE_URL, localStorage: [{ name: 'handygrid.theme', value: themeShot.theme }] },
          ],
        },
      })
      const page = await context.newPage()
      await signIn(page, 'demo@handygrid.test')
      // A hard reload right after sign-in can bounce to login once in dev
      // (the MSW service-worker control race — see e2e/account.spec.js).
      await page.goto(`${BASE_URL}${shot.path}`)
      if (page.url().includes('/auth/login')) {
        await signIn(page, 'demo@handygrid.test')
        await page.goto(`${BASE_URL}${shot.path}`)
      }
      await page.waitForTimeout(500)

      const file = `${OUT_DIR}/${shot.shot}-${themeShot.name}.png`
      await page.screenshot({ path: file })
      console.log(`${shot.shot}-${themeShot.name}: saved (theme applied: ${themeShot.theme})`)

      // Token contract on the account chrome. The wizard is route-only
      // (registry nav: null — nothing in the nav to be active, by design),
      // so the active-pill check applies to the account surfaces only.
      if (shot.name !== 'wizard') {
        const active = page
          .locator('.hg-portal-nav-link.active, .hg-account-subnav .active')
          .first()
        if ((await active.count()) === 0) {
          fail(`${shot.shot} ${themeShot.theme}: no active nav link`)
        } else {
          const bg = await active.evaluate((el) => getComputedStyle(el).backgroundColor)
          if (bg !== TOKENS[themeShot.theme].primary) {
            fail(`${shot.shot} ${themeShot.theme}: active nav bg ${bg} ≠ primary ${TOKENS[themeShot.theme].primary}`)
          }
        }
      }

      if (shot.name === 'account-overview') {
        const bar = page.locator('.hg-completeness .progress-bar')
        if ((await bar.count()) === 0) {
          fail(`overview ${themeShot.theme}: completeness bar missing`)
        } else {
          const bg = await bar.evaluate((el) => getComputedStyle(el).backgroundColor)
          if (bg !== TOKENS[themeShot.theme].primary) {
            fail(`overview ${themeShot.theme}: completeness bar ${bg} ≠ primary`)
          }
        }
      }

      if (shot.name === 'account-addresses') {
        const badge = page.locator('[data-testid="default-badge"]')
        if ((await badge.count()) === 0) {
          fail(`addresses ${themeShot.theme}: default badge missing`)
        } else {
          const color = await badge.evaluate((el) => getComputedStyle(el).color)
          if (color !== TOKENS[themeShot.theme].gold) {
            fail(`addresses ${themeShot.theme}: badge color ${color} ≠ gold`)
          }
        }
      }
      await context.close()
    }
  }
  await browser.close()
  if (failures > 0) {
    console.error(`${failures} style check(s) FAILED`)
    process.exit(1)
  }
  console.log('ALL ACCOUNT STYLE CHECKS PASS')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
