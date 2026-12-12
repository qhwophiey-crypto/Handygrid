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
await page.goto('http://localhost:4173/auth/register', { waitUntil: 'domcontentloaded' })

const snapshot = () => page.evaluate(() => {
  const panel = document.querySelector('.hg-auth-panel')
  const card = document.querySelector('.hg-login-card, .hg-auth-card, form')
  const fields = [...document.querySelectorAll('.hg-auth-panel input, .hg-auth-panel .hg-field')].map((el) => (el.id || el.name || el.type))
  return {
    t: Math.round(performance.now()),
    panelH: panel ? Math.round(panel.getBoundingClientRect().height) : null,
    cardH: card ? Math.round(card.getBoundingClientRect().height) : null,
    fields,
    bodyScrollH: document.body.scrollHeight,
  }
})
const early = await snapshot()
await page.waitForTimeout(2500)
const late = await snapshot()
console.log('EARLY', JSON.stringify(early, null, 1))
console.log('LATE ', JSON.stringify(late, null, 1))
await browser.close()
