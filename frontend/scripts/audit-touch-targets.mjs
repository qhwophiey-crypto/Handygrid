#!/usr/bin/env node
/**
 * PR #9 touch-target audit (assignment mobile-first bar: "Touch targets
 * ≥ 44 px"). Walks the key screens at 375 px and measures every VISIBLE
 * interactive element's hit box, reporting anything under 44 x 44.
 *
 * Usage: npm run dev   node scripts/audit-touch-targets.mjs
 */
import { chromium } from '@playwright/test'

const BASE_URL = process.env.BASE_URL || 'http://localhost:5173'

// The screens where touching happens most: the public forms and the densest
// authed surfaces (list rows with small buttons are the risk).
const SCREENS = [
  { name: 'login', path: '/auth/login', ready: '#login-identifier' },
  { name: 'register', path: '/auth/register', ready: 'form' },
  { name: 'forgot', path: '/auth/forgot-password', ready: 'form' },
]

async function signIn(page, identity) {
  await page.goto(`${BASE_URL}/auth/login`)
  await page.getByLabel(/Email or phone number/).fill(identity)
  await page.getByLabel('Password', { exact: true }).fill('Password123!')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL(/\/app/)
}

async function measure(page, name) {
  const under = await page.evaluate(() => {
    const interactive = [...document.querySelectorAll('a, button, input, select, textarea, [role="button"], [role="switch"], [role="checkbox"]')]
    const problems = []
    for (const el of interactive) {
      // Checkboxes/radios: the LABEL is the hit target (wrapping label or
      // sibling label[for] — react-bootstrap renders the sibling form; the
      // whole row toggles, the input is just the visual state — WCAG 2.5.8's
      // label exception). Measure the label's box instead.
      let target = el
      if (el.type === 'checkbox' || el.type === 'radio') {
        const label = el.closest('label') ?? (el.id ? document.querySelector(`label[for="${el.id}"]`) : null)
        if (label) target = label
      }
      const rect = target.getBoundingClientRect()
      const styles = getComputedStyle(el)
      if (styles.display === 'none' || styles.visibility === 'hidden' || rect.width === 0) continue
      // WCAG 2.5.8 inline exception: a link that sits inside a sentence
      // (the consent copy's Terms/Privacy links) is not held to the 44 px
      // minimum. Forcing a 44 px line box there stretched the label to two
      // 44 px rows and opened a visible gap in the sentence.
      if (el.tagName === 'A' && styles.display === 'inline' && el.closest('.form-check-label')) continue
      // Off-screen (dropdown menus not open, etc.) — visible box only.
      if (rect.bottom < 0 || rect.top > window.innerHeight) continue
      if (rect.width < 44 || rect.height < 44) {
        problems.push({
          tag: target.tagName.toLowerCase(),
          label: (el.getAttribute('aria-label') || el.textContent || el.getAttribute('placeholder') || el.id || '?').trim().slice(0, 40),
          w: Math.round(rect.width),
          h: Math.round(rect.height),
        })
      }
    }
    return problems
  })
  return { name, under }
}

const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 375, height: 812 } })
const page = await context.newPage()

const results = []
for (const screen of SCREENS) {
  await page.goto(`${BASE_URL}${screen.path}`)
  await page.locator(screen.ready).first().waitFor()
  results.push(await measure(page, screen.name))
}

// The authed shell + the densest account surfaces.
await signIn(page, 'demo@handygrid.test')
for (const [name, path, ready] of [
  ['home', '/app', '[data-testid="portal-page"]'],
  ['account-overview', '/app/account', '[data-testid="account-surface"]'],
  ['account-addresses', '/app/account/addresses', '[data-testid="account-surface"]'],
  ['account-sessions', '/app/account/sessions', '[data-testid="account-surface"]'],
  ['wizard', '/app/profile-setup', '[data-testid="wizard-step"]'],
]) {
  await page.goto(`${BASE_URL}${path}`)
  await page.locator(ready).first().waitFor()
  results.push(await measure(page, name))
}

await browser.close()

let failures = 0
for (const { name, under } of results) {
  if (under.length === 0) {
    console.log(`${name}: all touch targets ≥ 44px`)
  } else {
    failures += under.length
    console.log(`${name}: ${under.length} under 44px`)
    for (const item of under) {
      console.log(`   ${item.tag} "${item.label}" ${item.w}x${item.h}`)
    }
  }
}
process.exit(failures > 0 ? 1 : 0)
