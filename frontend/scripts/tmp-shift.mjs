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
await page.goto('http://localhost:4173/auth/register', { waitUntil: 'load' })
await page.evaluate(() => new Promise((resolve) => {
  window.__shifts = []
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      if (!e.hadRecentInput) {
        window.__shifts.push({
          value: e.value,
          time: Math.round(e.startTime),
          sources: (e.sources || []).map((s) => ({
            node: s.node ? (s.node.nodeName + (s.node.className ? '.' + String(s.node.className).slice(0, 40) : '')) : '?',
            prev: JSON.stringify(s.previousRect),
            cur: JSON.stringify(s.currentRect),
          })),
        })
      }
    }
  }).observe({ type: 'layout-shift', buffered: true })
  setTimeout(resolve, 6000)
}))
const shifts = await page.evaluate(() => window.__shifts)
for (const s of shifts) {
  console.log('SHIFT', s.value.toFixed(4), 'at', s.time + 'ms')
  for (const src of s.sources.slice(0, 3)) console.log('   ', src.node, '\n     ', src.prev, '->', src.cur)
}
await browser.close()
