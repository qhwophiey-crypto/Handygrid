#!/usr/bin/env node
/**
 * Evidence: screenshot the foundation showcase at 375px and 1280px in light
 * and dark mode against the production preview build. Evidence for the
 * rendered finish gate (frontend-design-direction).
 *
 * Usage: npm run build && npm run preview -- --port 4173 --strictPort
 *        node scripts/capture-evidence.mjs [pr-folder] [path] [label]
 *        (defaults: pr-000, /dev/foundation, path-derived)
 */
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const BASE_URL = process.env.BASE_URL || 'http://localhost:4173'
const PR_FOLDER = process.argv[2] ?? 'pr-000'
const PAGE_PATH = process.argv[3] ?? '/dev/foundation'
const LABEL =
  process.argv[4] ??
  (PAGE_PATH.replace(/[^\w]+/g, '-').replace(/^-|-$/g, '') || 'page')
const OUT_DIR = resolve(HERE, `../../docs/frontend/screenshots/${PR_FOLDER}`)

const SHOTS = [
  { name: '1280-light', width: 1280, height: 800, theme: 'light' },
  { name: '1280-dark', width: 1280, height: 800, theme: 'dark' },
  { name: '375-light', width: 375, height: 812, theme: 'light' },
  { name: '375-dark', width: 375, height: 812, theme: 'dark' },
]

async function main() {
  mkdirSync(OUT_DIR, { recursive: true })
  const browser = await chromium.launch()

  for (const shot of SHOTS) {
    const context = await browser.newContext({
      viewport: { width: shot.width, height: shot.height },
      deviceScaleFactor: 1,
      // Deterministic theme: set the persisted preference before any page JS.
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
    await page.goto(`${BASE_URL}${PAGE_PATH}`, { waitUntil: 'networkidle' })
    // Let the hg-rise entrance settle; fonts are network-loaded woff2.
    await page.waitForTimeout(600)

    const applied = await page.evaluate(
      () => document.documentElement.getAttribute('data-bs-theme'),
    )
    if (applied !== shot.theme) {
      throw new Error(
        `${shot.name}: expected data-bs-theme=${shot.theme}, got ${applied}`,
      )
    }

    const file = join(OUT_DIR, `${LABEL}-${shot.name}.png`)
    await page.screenshot({ path: file, fullPage: true })
    console.log(`${LABEL}-${shot.name}: saved ${file} (theme applied: ${applied})`)
    await context.close()
  }

  await browser.close()
  console.log('DONE')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
