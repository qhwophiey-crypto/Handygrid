import { chromium } from '@playwright/test'
const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 375, height: 812 } })
const page = await context.newPage()
const cdp = await context.newCDPSession(page)
await cdp.send('Network.enable')
await cdp.send('Network.emulateNetworkConditions', {
  downloadThroughput: Math.round((1.6 * 1024 * 1024) / 8),
  uploadThroughput: Math.round((750 * 1024) / 8),
  latency: 150, offline: false, connectionType: 'cellular4g',
})
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
await page.goto('http://localhost:4173/auth/register', { waitUntil: 'commit' })
for (const wait of [500, 1500, 2500, 4000]) {
  await page.waitForTimeout(wait === 500 ? 500 : 1000)
  const snap = await page.evaluate(() => ({
    t: Math.round(performance.now()),
    h1: document.querySelector('.hg-auth-panel h1, .hg-auth-panel h2, .hg-auth-panel .hg-kicker')?.textContent?.slice(0, 40) ?? null,
    inputs: document.querySelectorAll('input').length,
    card: Boolean(document.querySelector('.hg-login-card')),
    bodyLen: document.body.innerHTML.length,
  }))
  console.log(JSON.stringify(snap))
}
await browser.close()
