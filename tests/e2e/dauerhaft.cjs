// Neustart, Flugmodus und App-Update.
const { cpSync, mkdtempSync, readFileSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')
const { tmpdir } = require('node:os')
const { server, oeffne, testfotos, abzug, pruefer, kamera, DIST } = require('./hilfe.cjs')

;(async () => {
  const pruefe = pruefer('Dauerhaft')
  const neu = mkdtempSync(join(tmpdir(), 'lookbook-neu-'))
  cpSync(DIST, neu, { recursive: true })
  writeFileSync(join(neu, 'index.html'), readFileSync(join(neu, 'index.html'), 'utf8').replace('<title>Lookbook', '<title>Lookbook Neu'))
  const sw = readFileSync(join(neu, 'sw.js'), 'utf8')
  const swNeu = sw.replace(/(url:"index\.html",revision:")[^"]+|(revision:")[^"]+(",url:"index\.html")/, (m, a, b, c) => (a ? `${a}neu` : `${b}neu${c}`))
  if (sw === swNeu) throw new Error('Revision im Service Worker nicht gefunden')
  writeFileSync(join(neu, 'sw.js'), swNeu)
  let ordner = DIST
  const s = await server(() => ordner)
  const fotos = await testfotos(2)
  const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b)

  let a = await oeffne()
  await a.seite.goto(s.url)
  await kamera(a.seite).setInputFiles(fotos[0])
  await a.seite.getByRole('button', { name: 'Sport', exact: true }).tap()
  await a.seite.getByText('In „Sport“ gespeichert').waitFor()
  await a.seite.evaluate(() => navigator.serviceWorker.ready)
  const vorher = await abzug(a.seite)
  await a.ctx.close()

  a = await oeffne({ profil: a.profil, offline: true })
  await a.seite.goto(s.url)
  await a.seite.waitForSelector('.album img')
  pruefe('Neustart im Flugmodus: alles noch da', gleich(await abzug(a.seite), vorher))
  await kamera(a.seite).setInputFiles(fotos[1])
  await a.seite.getByRole('button', { name: 'Cozy', exact: true }).tap()
  await a.seite.getByText('In „Cozy“ gespeichert').waitFor()
  const vorUpdate = await abzug(a.seite)
  pruefe('Im Flugmodus gespeichert', vorUpdate.outfits.length === 2)

  ordner = neu
  await a.ctx.setOffline(false)
  await a.seite.reload()
  await a.seite.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update())
  await a.seite.getByRole('button', { name: 'Aktualisieren', exact: true }).tap()
  await a.seite.waitForFunction(() => document.title === 'Lookbook Neu')
  await a.seite.waitForSelector('.album img')
  pruefe('App-Update: alles noch da', gleich(await abzug(a.seite), vorUpdate))
  await a.ctx.close()

  // Update, ohne dass die App seit der Installation je neu gestartet wurde
  ordner = DIST
  a = await oeffne()
  await a.seite.goto(s.url)
  await a.seite.evaluate(() => navigator.serviceWorker.ready)
  ordner = neu
  await a.seite.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update())
  await a.seite.getByRole('button', { name: 'Aktualisieren', exact: true }).tap()
  await a.seite.waitForFunction(() => document.title === 'Lookbook Neu', null, { timeout: 8000 })
  pruefe('Update auch ohne vorherigen Neustart', true)
  await a.ctx.close(); s.zu(); pruefe.ende()
})().catch((e) => { console.error(String(e).slice(0, 700)); process.exit(1) })
