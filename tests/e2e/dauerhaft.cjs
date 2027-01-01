// Neustart, Flugmodus, App-Update, Speichern ohne Standort und Netz, spätes Wetter.
const { cpSync, mkdtempSync, readFileSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')
const { tmpdir } = require('node:os')
const { server, oeffne, testfotos, abzug, pruefer, bild, DIST } = require('./hilfe.cjs')

;(async () => {
  const pruefe = pruefer('Dauerhaft')
  const neu = mkdtempSync(join(tmpdir(), 'lookbook-neu-'))
  cpSync(DIST, neu, { recursive: true })
  // „Version 2“: geänderte index.html mit neuer Revision im Service Worker
  writeFileSync(join(neu, 'index.html'), readFileSync(join(neu, 'index.html'), 'utf8').replace('<title>Lookbook', '<title>Lookbook Neu'))
  const sw = readFileSync(join(neu, 'sw.js'), 'utf8')
  const swNeu = sw.replace(/(url:"index\.html",revision:")[^"]+|(revision:")[^"]+(",url:"index\.html")/, (m, a, b, c) => (a ? `${a}neu` : `${b}neu${c}`))
  if (sw === swNeu) throw new Error('Revision im Service Worker nicht gefunden')
  writeFileSync(join(neu, 'sw.js'), swNeu)
  let ordner = DIST
  const s = await server(() => ordner)
  const fotos = await testfotos(3)

  let a = await oeffne()
  a.stand.verzoegerung = 1500
  await a.seite.goto(s.url)
  await a.seite.locator('.sucher input').setInputFiles(fotos[0])
  await a.seite.getByRole('button', { name: 'Sport' }).tap()
  await a.seite.getByRole('button', { name: 'Speichern' }).tap()
  await a.seite.getByText('Heute erfasst').waitFor()
  const sofort = (await abzug(a.seite)).tragen[0]
  await a.seite.waitForTimeout(2200)
  const spaeter = (await abzug(a.seite)).tragen[0]
  pruefe('Speichern wartet nicht aufs Wetter, es kommt nach', sofort.temperatur === undefined && spaeter.temperatur === 7)
  await a.seite.evaluate(() => navigator.serviceWorker.ready)
  const vorher = await abzug(a.seite)
  await a.ctx.close()

  // Neustart im Flugmodus
  a = await oeffne({ profil: a.profil, offline: true })
  await a.seite.goto(s.url)
  await a.seite.getByText('Heute erfasst').waitFor()
  pruefe('Neustart im Flugmodus: alles noch da', JSON.stringify(await abzug(a.seite)) === JSON.stringify(vorher))
  await a.seite.locator('.heute-aktionen input').setInputFiles(fotos[1])
  await a.seite.getByRole('button', { name: 'Warm' }).tap()
  await a.seite.getByRole('button', { name: 'Speichern' }).tap()
  await a.seite.getByText('Heute 2 Outfits').waitFor()
  pruefe('Im Flugmodus gespeichert, Wärme von Hand', (await abzug(a.seite)).outfits.some((o) => o.waerme === 'warm'))
  const vorUpdate = await abzug(a.seite)

  // Update
  ordner = neu
  await a.ctx.setOffline(false)
  await a.seite.reload()
  await a.seite.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update())
  await a.seite.getByText('Neue Version bereit').waitFor()
  await bild(a.seite, '14-update')
  await a.seite.getByRole('button', { name: 'Aktualisieren', exact: true }).tap()
  await a.seite.waitForFunction(() => document.title === 'Lookbook Neu')
  await a.seite.getByText('Heute 2 Outfits').waitFor()
  pruefe('App-Update: alles noch da', JSON.stringify(await abzug(a.seite)) === JSON.stringify(vorUpdate))
  await a.ctx.close()
  ordner = DIST

  // Ohne Standort
  a = await oeffne({ standort: false })
  await a.seite.goto(s.url)
  await a.seite.getByText('Standort für das Wetter erlauben').waitFor()
  await a.seite.locator('.sucher input').setInputFiles(fotos[2])
  await a.seite.getByRole('button', { name: 'Speichern' }).tap()
  await a.seite.getByText('Heute erfasst').waitFor()
  const o = await abzug(a.seite)
  pruefe('Ohne Standort gespeichert, kein Wetterabruf', o.outfits.length === 1 && o.outfits[0].waerme === undefined && a.abrufe.length === 0)
  await a.seite.locator('.wetter').tap()
  await a.seite.getByText(/Standort (gesperrt|für das)/).waitFor()
  await a.ctx.close()
  s.zu(); pruefe.ende()
})().catch((e) => { console.error(e); process.exit(1) })
