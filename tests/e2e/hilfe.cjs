// Gemeinsame Helfer für die Browsertests. Brauchen Playwright mit Chromium.
const { chromium } = require('playwright')
const { createServer } = require('node:http')
const { readFileSync, existsSync, mkdtempSync } = require('node:fs')
const { extname, join } = require('node:path')
const { tmpdir } = require('node:os')

const TYPEN = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }

/** Liefert wie GitHub Pages nur Dateien unter /lookbook/ aus. ordner() darf sich ändern (Update-Test). */
async function server(ordner) {
  const s = createServer((req, res) => {
    const pfad = decodeURIComponent(new URL(req.url, 'http://x').pathname)
    const datei = join(ordner(), pfad.replace(/^\/lookbook\//, '') || 'index.html')
    if (!pfad.startsWith('/lookbook/') || !existsSync(datei)) return res.writeHead(404).end()
    res.writeHead(200, { 'content-type': TYPEN[extname(datei)] ?? 'application/octet-stream', 'cache-control': 'no-cache' })
    res.end(readFileSync(datei))
  })
  await new Promise((ok) => s.listen(0, ok))
  return { url: `http://localhost:${s.address().port}/lookbook/`, zu: () => s.close() }
}

const IPHONE17 = {
  // Fläche der installierten App: 874 minus Statusleiste
  viewport: { width: 402, height: 812 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
  locale: 'de-DE',
  timezoneId: 'Europe/Berlin',
  acceptDownloads: true,
}

async function oeffne({ standort = true, profil = mkdtempSync(join(tmpdir(), 'lookbook-')), wetter = { temp: 7, code: 61, hoch: 14, tief: 5 }, ...mehr } = {}) {
  const ctx = await chromium.launchPersistentContext(profil, {
    ...IPHONE17,
    ...(standort && { geolocation: { latitude: 48.13743, longitude: 11.57549 }, permissions: ['geolocation'] }),
    ...mehr,
  })
  const abrufe = []
  const stand = { wetter, verzoegerung: 0 }
  await ctx.route('https://api.open-meteo.com/**', async (r) => {
    abrufe.push(r.request().url())
    if (stand.verzoegerung) await new Promise((ok) => setTimeout(ok, stand.verzoegerung))
    if (!stand.wetter) return r.abort()
    const w = stand.wetter
    await r.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { current: { temperature_2m: w.temp, weather_code: w.code }, daily: { temperature_2m_max: [w.hoch], temperature_2m_min: [w.tief] } } }).catch(() => {})
  })
  const seite = ctx.pages()[0] ?? (await ctx.newPage())
  const cdp = await ctx.newCDPSession(seite)
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, bottom: 34, left: 0, right: 0 } })
  const fehler = []
  seite.on('pageerror', (e) => fehler.push(String(e)))
  seite.on('console', (m) => m.type() === 'error' && fehler.push(m.text()))
  return { ctx, seite, fehler, abrufe, stand, profil }
}

/** Gezeichnetes Testfoto als JPEG, auf Wunsch mit EXIF-Drehung und Aufnahmedatum. */
async function testfotos(anzahl, { breite = 900, hoehe = 1200, drehung, datum } = {}) {
  const browser = await chromium.launch()
  const seite = await browser.newPage()
  const roh = await seite.evaluate(
    ([n, b, h, quer]) =>
      Array.from({ length: n }, (_, i) => {
        const c = Object.assign(document.createElement('canvas'), { width: b, height: h })
        const x = c.getContext('2d')
        // EXIF-Drehung 6: Der Sensor speichert das Hochformat um 90° nach links gedreht.
        if (quer) { x.translate(0, h); x.rotate(-Math.PI / 2); x.scale(h / 900, b / 1200) } else x.scale(b / 900, h / 1200)
        const f = (d, s, l) => `hsl(${(i * 47 + d) % 360} ${s}% ${l}%)`
        x.fillStyle = f(200, 12, 86); x.fillRect(0, 0, 900, 1200)
        x.fillStyle = f(30, 18, 70); x.fillRect(0, 1010, 900, 190)
        x.fillStyle = '#c99f83'; x.beginPath(); x.arc(450, 215, 72, 0, 7); x.fill(); x.fillRect(425, 270, 50, 60)
        x.fillStyle = f(0, 45, 42); x.beginPath(); x.roundRect(325, 310, 250, 330, 40); x.fill()
        x.beginPath(); x.roundRect(262, 325, 72, 290, 34); x.roundRect(566, 325, 72, 290, 34); x.fill()
        x.fillStyle = f(160, 22, 28); x.fillRect(340, 620, 102, 430); x.fillRect(458, 620, 102, 430)
        x.fillStyle = '#222'; x.beginPath(); x.roundRect(318, 1040, 126, 42, 18); x.roundRect(456, 1040, 126, 42, 18); x.fill()
        return c.toDataURL('image/jpeg', 0.9).split(',')[1]
      }),
    [anzahl, breite, hoehe, drehung === 6],
  )
  await browser.close()
  return roh.map((b64, i) => ({
    name: `IMG_${1000 + i}.jpg`,
    mimeType: 'image/jpeg',
    buffer: mitExif(Buffer.from(b64, 'base64'), drehung, typeof datum === 'function' ? datum(i) : datum),
  }))
}

function mitExif(jpeg, drehung, datum) {
  if (!drehung && !datum) return jpeg
  const t = Buffer.alloc(8 + 2 + 24 + 4 + 2 + 12 + 4 + 20)
  t.write('II*\0', 0, 'latin1'); t.writeUInt32LE(8, 4)
  t.writeUInt16LE(2, 8)
  const feld = (ab, tag, typ, n, wert) => { t.writeUInt16LE(tag, ab); t.writeUInt16LE(typ, ab + 2); t.writeUInt32LE(n, ab + 4); t.writeUInt32LE(wert, ab + 8) }
  feld(10, 0x0112, 3, 1, drehung ?? 1)
  feld(22, 0x8769, 4, 1, 38)
  t.writeUInt16LE(datum ? 1 : 0, 38)
  if (datum) { feld(40, 0x9003, 2, 20, 56); t.write(`${datum}\0`, 56, 'latin1') }
  const inhalt = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), t])
  const kopf = Buffer.from([0xff, 0xe1, 0, 0]); kopf.writeUInt16BE(inhalt.length + 2, 2)
  return Buffer.concat([jpeg.subarray(0, 2), kopf, inhalt, jpeg.subarray(2)])
}

/** Kompletter Datenbankinhalt, Fotos als SHA-256, bildIds durch die Hashes ersetzt. */
const abzug = (seite) =>
  seite.evaluate(async () => {
    const db = await new Promise((ok, f) => { const r = indexedDB.open('lookbook'); r.onsuccess = () => ok(r.result); r.onerror = f })
    const alle = (t) => new Promise((ok, f) => { const r = db.transaction(t).objectStore(t).getAll(); r.onsuccess = () => ok(r.result); r.onerror = f })
    const hash = async (b) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map((x) => x.toString(16).padStart(2, '0')).join('')
    const [outfits, tragen, kategorien, fotos, vorschau] = await Promise.all(['outfits', 'tragen', 'kategorien', 'fotos', 'vorschau'].map(alle))
    db.close()
    const h = async (l) => new Map(await Promise.all(l.map(async (b) => [b.bildId, await hash(b.daten)])))
    const [hf, hv] = [await h(fotos), await h(vorschau)]
    return { outfits: outfits.map(({ bildId, ...o }) => ({ ...o, foto: hf.get(bildId), vorschau: hv.get(bildId) })), tragen, kategorien, bilder: [fotos.length, vorschau.length] }
  })

function pruefer(titel) {
  let schlecht = 0
  const pruefe = (name, ok, info = '') => {
    if (!ok) schlecht++
    console.log(`${ok ? '✓' : '✗'} ${titel}: ${name}${info !== '' ? ` (${info})` : ''}`)
  }
  pruefe.ende = () => { process.exitCode = schlecht ? 1 : 0 }
  return pruefe
}

const bilderOrdner = process.env.BILDER
const bild = async (seite, name) => {
  if (!bilderOrdner) return
  await seite.waitForTimeout(350) // Einblendung abwarten
  await seite.screenshot({ path: join(bilderOrdner, `${name}.png`) })
}

module.exports = { server, oeffne, testfotos, abzug, pruefer, bild, DIST: join(__dirname, '../../dist') }
