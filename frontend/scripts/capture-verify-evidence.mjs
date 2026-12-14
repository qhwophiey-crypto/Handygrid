#!/usr/bin/env node
/**
 * Evidence: screenshot the REAL verify screen at 375px and 1280px in light
 * and dark mode. The verify screen needs its journey state (the target in
 * location state — direct URLs show the honest fallback), so each shot
 * registers a fresh account through the real UI first, then screenshots
 * the OTP screen it lands on.
 *
 * Usage: npm run build && npm run preview -- --port 4173 --strictPort
 *        node scripts/capture-verify-evidence.mjs
 */
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const BASE_URL = process.env.BASE_URL || 'http://localhost:4173'
const OUT_DIR = resolve(HERE, '../../docs/frontend/screenshots/pr-005')
const LABEL = 'verify'

const SHOTS = [
  { name: '1280-light', width: 1280, height: 800, theme: 'light' },
  { name: '1280-dark', width: 1280, height: 800, theme: 'dark' },
  { name: '375-light', width: 375, height: 812, theme: 'light' },
  { name: '375-dark', width: 375, height: 812, theme: 'dark' },
]

/** Register a fresh account; the app routes to the verify screen. */
async function reachVerifyScreen(page) {
  await page.goto(`${BASE_URL}/auth/register`, { waitUntil: 'networkidle' })
  const email = `shot.${Date.now()}.${Math.random().toString(36).slice(2, 8)}@example.com`
  await page.getByLabel('First name').fill('Evidence')
  await page.getByLabel('Last name').fill('Shot')
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Phone number').fill('0241234567')
  await page.getByLabel('Password', { exact: true }).fill('serene-kente-gold-9')
  await page.getByLabel('Confirm password', { exact: true }).fill('serene-kente-gold-9')
  await page.getByLabel(/I accept the Terms of Service/).check()
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.waitForURL(/\/auth\/verify\?purpose=REGISTRATION&channel=EMAIL$/, {
    timeout: 10_000,
  })
  await page.waitForTimeout(600) // entrance + fonts settle
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true })
  const browser = await chromium.launch()

  for (const shot of SHOTS) {
    const context = await browser.newContext({
      viewport: { width: shot.width, height: shot.height },
      deviceScaleFactor: 1,
      storageState: {
        cookies: [],
        origins: [
          {
            origin: BASE_URL,
            localStorage: [{ name: 'handygrid.theme', value: shot.theme }],
          },
        ],
      },
    })
    const page = await context.newPage()
    await reachVerifyScreen(page)

    const applied = await page.evaluate(
      () => document.documentElement.getAttribute('data-bs-theme'),
    )
    if (applied !== shot.theme) {
      throw new Error(`theme not applied: wanted ${shot.theme}, got ${applied}`)
    }

    const file = join(OUT_DIR, `${LABEL}-${shot.name}.png`)
    await page.screenshot({ path: file, fullPage: true })
    console.log(`${LABEL}-${shot.name}: saved ${file} (theme applied: ${shot.theme})`)
    await context.close()
  }
  await browser.close()
  console.log('DONE')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
