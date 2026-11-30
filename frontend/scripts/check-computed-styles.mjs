#!/usr/bin/env node
/**
 * PR #0 evidence: computed-style assertions for the token contract. No visual
 * eyeballs in this environment — this script proves programmatically that the
 * rendered page uses the expected palette/type in BOTH themes (values from
 * scripts/design_tokens.py; see docs/frontend/decisions.md ADR-002/004).
 *
 * Usage: npm run build && npm run preview -- --port 4173 --strictPort
 *        node scripts/check-computed-styles.mjs
 */
import { chromium } from '@playwright/test'

const BASE_URL = process.env.BASE_URL || 'http://localhost:4173'

// Chromium serialises colours authored in OKLCH as oklch() — which is itself
// evidence the --hg- tokens are applied first-class (values from tokens.scss).
const EXPECTED = {
  light: {
    bodyBg: 'oklch(0.985 0.006 90)', // --hg-sand-50
    btnPrimaryBg: 'oklch(0.45 0.115 155)', // --hg-green-600
    btnPrimaryText: 'oklch(0.985 0.006 90)', // --hg-primary-fg
  },
  dark: {
    bodyBg: 'oklch(0.17 0.008 160)', // --hg-charcoal-950
    btnPrimaryBg: 'oklch(0.77 0.14 155)', // --hg-green-400
    btnPrimaryText: 'oklch(0.17 0.008 160)', // --hg-primary-fg
  },
}

async function main() {
  const browser = await chromium.launch()
  let failures = 0

  for (const theme of ['light', 'dark']) {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      storageState: {
        cookies: [],
        origins: [
          {
            origin: BASE_URL,
            localStorage: [{ name: 'handygrid.theme', value: theme }],
          },
        ],
      },
    })
    const page = await context.newPage()
    await page.goto(`${BASE_URL}/dev/foundation`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(300)

    const applied = await page.evaluate(
      () => document.documentElement.getAttribute('data-bs-theme'),
    )
    const checks = await page.evaluate(() => {
      const button = document.querySelector('.btn-primary')
      const heading = document.querySelector('h1')
      return {
        bodyBg: getComputedStyle(document.body).backgroundColor,
        bodyFont: getComputedStyle(document.body).fontFamily,
        btnPrimaryBg: button ? getComputedStyle(button).backgroundColor : null,
        btnPrimaryText: button ? getComputedStyle(button).color : null,
        headingFont: heading ? getComputedStyle(heading).fontFamily : null,
      }
    })

    const assertions = [
      ['data-bs-theme applied', applied, theme],
      ['body background', checks.bodyBg, EXPECTED[theme].bodyBg],
      ['btn-primary background', checks.btnPrimaryBg, EXPECTED[theme].btnPrimaryBg],
      ['btn-primary text', checks.btnPrimaryText, EXPECTED[theme].btnPrimaryText],
      ['body font is Inter', checks.bodyFont.includes('Inter'), true],
      ['heading font is Fraunces', checks.headingFont.includes('Fraunces'), true],
    ]

    for (const [name, actual, expected] of assertions) {
      const pass = String(actual) === String(expected)
      if (!pass) failures += 1
      console.log(
        `${pass ? 'PASS' : 'FAIL'} [${theme}] ${name}: ${actual}${pass ? '' : ` (expected ${expected})`}`,
      )
    }
    await context.close()
  }

  await browser.close()
  if (failures > 0) {
    console.error(`${failures} computed-style check(s) FAILED`)
    process.exit(1)
  }
  console.log('ALL COMPUTED-STYLE CHECKS PASS')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
