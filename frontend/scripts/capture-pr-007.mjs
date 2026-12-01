#!/usr/bin/env node
/**
 * PR #7 evidence: portal shells are AUTHED surfaces, so this capture signs
 * in first (against the DEV server — MSW mocks on, ADR-005), then:
 *   1. screenshots each portal at 375px and 1280px, light and dark;
 *   2. asserts the shell's computed styles against the token contract
 *      (active nav pill = accent ink-on-accent, SUPER_ADMIN badge = gold,
 *      banner = a warning tint, both themes).
 *
 * Usage: npm run dev (port 5173)   node scripts/capture-pr-007.mjs
 */
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const BASE_URL = process.env.BASE_URL || 'http://localhost:5173'
const OUT_DIR = resolve(HERE, '../../docs/frontend/screenshots/pr-007')

const IDENTITIES = [
  { email: 'demo@handygrid.test', name: 'Kofi Mensah', path: '/app', label: 'customer' },
  { email: 'provider@handygrid.test', name: 'Ama Boateng', path: '/provider', label: 'provider' },
  { email: 'superadmin@handygrid.test', name: 'Abena Osei', path: '/admin', label: 'admin' },
]

const SHOTS = [
  { name: '1280-light', width: 1280, height: 800, theme: 'light' },
  { name: '1280-dark', width: 1280, height: 800, theme: 'dark' },
  { name: '375-light', width: 375, height: 812, theme: 'light' },
  { name: '375-dark', width: 375, height: 812, theme: 'dark' },
]

// Active nav = the PRIMARY green family (like every primary action); the
// SUPER_ADMIN badge = kente gold accent. Same values the PR #0 style check
// asserts for btn-primary (ADR-004/017).
const AC = {
  light: {
    accent: 'oklch(0.45 0.115 155)', // --hg-primary (green-600)
    accentFg: 'oklch(0.985 0.006 90)',
    gold: 'oklch(0.53 0.12 70)', // --hg-gold-700
  },
  dark: {
    accent: 'oklch(0.77 0.14 155)', // --hg-primary (green-400)
    accentFg: 'oklch(0.17 0.008 160)',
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
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true })
  const browser = await chromium.launch()

  for (const identity of IDENTITIES) {
    for (const shot of SHOTS) {
      const context = await browser.newContext({
        viewport: { width: shot.width, height: shot.height },
        storageState: {
          cookies: [],
          origins: [
            {
              origin: BASE_URL,
              localStorage: [
                { name: 'handygrid.theme', value: shot.theme },
                // Fresh profile: the mock session starts closed.
              ],
            },
          ],
        },
      })
      const page = await context.newPage()
      await signIn(page, identity.email)
      // Multi-role users land on their priority home (grill Q7: default
      // CUSTOMER); the portal switcher is the way across.
      await page.waitForURL(/\/app$|\/provider$|\/admin$/)
      if (!page.url().endsWith(identity.path)) {
        await page.getByRole('button', { name: new RegExp(identity.name) }).click()
        await page.getByTestId(`switch-to-${identity.path === '/admin' ? 'admin' : 'provider'}`).click()
        await page.waitForURL(new RegExp(`${identity.path}$`))
      }
      await page.waitForTimeout(400)

      const file = `${OUT_DIR}/${identity.label}-${shot.name}.png`
      await page.screenshot({ path: file, fullPage: false })
      console.log(`${identity.label}-${shot.name}: saved ${file} (theme applied: ${shot.theme})`)

      // Token contract on the real shell chrome.
      const active = page.locator('.hg-portal-nav-link.active').first()
      if (await active.count() === 0) {
        fail(`${identity.label} ${shot.theme}: no active nav link`)
      } else {
        const bg = await active.evaluate((el) => getComputedStyle(el).backgroundColor)
        const fg = await active.evaluate((el) => getComputedStyle(el).color)
        if (bg !== AC[shot.theme].accent) {
          fail(`${identity.label} ${shot.theme}: active nav bg ${bg} ≠ accent ${AC[shot.theme].accent}`)
        }
        if (fg !== AC[shot.theme].accentFg) {
          fail(`${identity.label} ${shot.theme}: active nav color ${fg} ≠ accent-fg`)
        }
      }

      // The portal content made it through the registry + chunks.
      const heading = await page.locator('h1').first().innerText().catch(() => null)
      if (!heading) fail(`${identity.label} ${shot.theme}: no page heading rendered`)

      if (identity.label === 'provider') {
        const banner = page.locator('.hg-verification-banner')
        if (await banner.count() === 0) {
          fail(`provider ${shot.theme}: verification banner missing`)
        } else {
          const bg = await banner.evaluate((el) => getComputedStyle(el).backgroundColor)
          if (bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent') {
            fail(`provider ${shot.theme}: banner bg transparent`)
          }
        }
      }
      if (identity.label === 'admin') {
        const badge = page.locator('[data-testid="elevated-badge"]')
        if (await badge.count() === 0) {
          fail(`admin ${shot.theme}: elevated badge missing`)
        } else {
          const color = await badge.evaluate((el) => getComputedStyle(el).color)
          if (color !== AC[shot.theme].gold) {
            fail(`admin ${shot.theme}: badge color ${color} ≠ gold ${AC[shot.theme].gold}`)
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
  console.log('ALL PORTAL SHELL STYLE CHECKS PASS')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
