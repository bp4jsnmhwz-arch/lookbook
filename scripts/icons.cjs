// Erzeugt die App-Icons aus favicon.svg. Nur nötig, wenn sich das Icon ändert.
// Aufruf: node scripts/icons.cjs (braucht Playwright mit Chromium)
const { chromium } = require('playwright')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')

const ordner = join(__dirname, '..', 'public')
// iOS und Android runden selbst ab, deshalb hier volle Fläche ohne eigene Ecken.
const svg = readFileSync(join(ordner, 'favicon.svg'), 'utf8').replace('rx="112" ', '')

;(async () => {
  const browser = await chromium.launch()
  const seite = await browser.newPage()
  for (const [name, px, anteil] of [
    ['apple-touch-icon.png', 180, 1],
    ['icon-192.png', 192, 1],
    ['icon-512.png', 512, 1],
    ['icon-maskable-512.png', 512, 0.8],
  ]) {
    await seite.setViewportSize({ width: px, height: px })
    await seite.setContent(
      `<body style="margin:0;background:#16181b;display:grid;place-items:center;height:100vh"><div style="width:${px * anteil}px;height:${px * anteil}px">${svg}</div>`,
    )
    await seite.screenshot({ path: join(ordner, name) })
  }
  await browser.close()
})()
