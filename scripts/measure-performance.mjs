#!/usr/bin/env node
/**
 * PR #9 performance measurement (assignment: "Measure and report; do not
 * assume"). The budgets: auth route initial JS ≤ 150 KB gzip (from the
 * build), LCP < 2.5 s, CLS < 0.1, INP < 200 ms on throttled 4G (mid-range
 * Android is the floor). Numbers land in
 * docs/frontend/auth-performance-report.md.
 *
 * Method: CDP network throttling (Lighthouse's "slow 4G" profile: 1.6 Mbps
 * down, 750 kbps up, 150 ms RTT) + 4x CPU throttle, cold cache per run,
 * 3 runs per screen, median reported. LCP + CLS from real PerformanceObserver
 * entries; INP proxied by the worst interaction-timing entry of a scripted
 * tap-and-type session (event timing's duration, the same signal Chrome's
 * INP uses).
 *
 * Usage (the PRODUCTION build — dev mode serves hundreds of module requests
 * and measures nothing real):
 *   npm run build && npm run preview   node scripts/measure-performance.mjs
 */
import { chromium } from '@playwright/test'

const BASE_URL = process.env.BASE_URL || 'http://localhost:4173'
const RUNS = 3

// CDP's Network.emulateNetworkConditions: downloadThroughput /
// uploadThroughput / latency — integers, bytes/s.
const SLOW_4G = {
  downloadThroughput: Math.round((1.6 * 1024 * 1024) / 8),
  uploadThroughput: Math.round((750 * 1024) / 8),
  latency: 150,
}

/**
 * Cold-load `path` under throttling and collect LCP + CLS + font timing.
 * The CDP session attaches to the MEASURED page (emulation is per-target —
 * a session on some other page throttles nothing here).
 */
async function measureLoad(browser, path) {
  const context = await browser.newContext({
    viewport: { width: 375, height: 812 },
  })
  const page = await context.newPage()
  const cdp = await context.newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Network.emulateNetworkConditions', {
    ...SLOW_4G,
    offline: false,
    connectionType: 'cellular4g',
  })
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })

  await page.goto(`${BASE_URL}${path}`, { waitUntil: 'load' })

  const metrics = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const result = { lcp: null, cls: 0, fontsMs: null, inpMs: null }
        const paintObserver = new PerformanceObserver((list) => {
          const entries = list.getEntries()
          const last = entries[entries.length - 1]
          if (last) result.lcp = Math.round(last.startTime)
        })
        paintObserver.observe({ type: 'largest-contentful-paint', buffered: true })
        const shiftObserver = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (!entry.hadRecentInput) result.cls += entry.value
          }
        })
        shiftObserver.observe({ type: 'layout-shift', buffered: true })
        // Event-timing entries are only reliably observable through a
        // PERSISTENT observer (the buffered timeline read misses them):
        // collect the slowest interaction into a page-level accumulator.
        const eventObserver = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (entry.interactionId > 0) {
              window.__inpWorst = Math.max(
                window.__inpWorst ?? 0,
                Math.round(entry.duration),
              )
            }
          }
        })
        eventObserver.observe({ type: 'event', buffered: true, durationThreshold: 16 })
        // A scripted interaction on the login: type + toggle theme.
        document.fonts.ready.then(() => {
          result.fontsMs = Math.round(performance.now())
        })
        // Wait for LCP to settle, then resolve (or resolve without it).
        setTimeout(() => resolve(result), 6000)
        setTimeout(() => paintObserver.disconnect(), 5900)
      }),
  )
  // Scripted interactions on the login screen only (the others vary by page).
  if (path === '/auth/login') {
    await page.getByLabel(/Email or phone number/).fill('demo@handygrid.test')
    await page.getByLabel('Password', { exact: true }).fill('Password123!')
    await page.getByRole('button', { name: /Colour theme/ }).click()
    await page.waitForTimeout(1200)
    metrics.inpMs = await page.evaluate(() => window.__inpWorst ?? null)
  }
  await context.close()
  return metrics
}

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

const browser = await chromium.launch()
const screens = [
  { name: 'login (auth route entry)', path: '/auth/login' },
  { name: 'register (customer)', path: '/auth/register' },
]

for (const screen of screens) {
  const runs = []
  for (let i = 0; i < RUNS; i += 1) {
    runs.push(await measureLoad(browser, screen.path))
  }
  const lcps = runs.map((r) => r.lcp).filter((v) => v !== null)
  console.log(`\n${screen.name} (${RUNS} cold runs, slow-4G + 4x CPU, median)`)
  console.log(`  LCP:  ${lcps.length ? `${median(lcps)} ms (budget < 2500)` : 'not observed'}`)
  console.log(`  CLS:  ${median(runs.map((r) => r.cls)).toFixed(3)} (budget < 0.100)`)
  const inp = runs.map((r) => r.inpMs).filter((v) => v !== null && v > 0)
  console.log(
    `  INP*: ${inp.length ? `${Math.max(...inp)} ms worst interaction (budget < 200)` : 'no interactions recorded'}`,
  )
  const fonts = runs.map((r) => r.fontsMs).filter((v) => v !== null)
  console.log(`  fonts.ready: ${fonts.length ? `${median(fonts)} ms` : 'n/a'}`)
}
await browser.close()
console.log('\nPERFORMANCE MEASUREMENT DONE')
