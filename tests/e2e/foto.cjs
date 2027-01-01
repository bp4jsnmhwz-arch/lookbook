// Zuschneiden im Bearbeitungsmodus und Kategorien per langem Drücken.
const { server, oeffne, testfotos, abzug, pruefer, bild, mediathek, DIST } = require('./hilfe.cjs')

;(async () => {
  const pruefe = pruefer('Foto')
  const s = await server(() => DIST)
  const { ctx, seite, fehler } = await oeffne({ colorScheme: 'light' })
  seite.setDefaultTimeout(6000)
  const knopf = (name) => seite.getByRole('button', { name, exact: true })
  const cdp = await ctx.newCDPSession(seite)
  const finger = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
  const mitte = async (ort) => { const b = await ort.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2, b] }
  async function ziehe(x1, y1, x2, y2) {
    await finger('touchStart', x1, y1)
    for (let i = 1; i <= 6; i++) {
      await finger('touchMove', x1 + ((x2 - x1) * i) / 6, y1 + ((y2 - y1) * i) / 6)
      await seite.waitForTimeout(16)
    }
    // Wie ein echter Finger kurz ruhen, sonst wertet Chromium die Geste als Schwung.
    await seite.waitForTimeout(120)
    await finger('touchEnd')
  }
  /** Maße und Farben des gespeicherten Fotos: Kopf und Hose sichtbar? */
  const foto = () => seite.evaluate(async () => {
    const db = await new Promise((ok) => { const r = indexedDB.open('lookbook'); r.onsuccess = () => ok(r.result) })
    const alle = (t) => new Promise((ok) => { const r = db.transaction(t).objectStore(t).getAll(); r.onsuccess = () => ok(r.result) })
    const [o] = (await alle('outfits')).sort((a, b) => b.erstelltAm - a.erstelltAm)
    const eins = async (t) => { const b = await createImageBitmap(new Blob([(await alle(t)).find((x) => x.bildId === o.bildId).daten])); return [b.width, b.height] }
    const r = { foto: await eins('fotos'), vorschau: await eins('vorschau') }; db.close(); return r
  })

  // Langsames Einlesen wie bei großen iPhone-Fotos: Die Kategorie wird gewählt, bevor alle Fotos da sind.
  await seite.addInitScript(() => {
    const echt = HTMLCanvasElement.prototype.toBlob
    HTMLCanvasElement.prototype.toBlob = function (ruf, ...rest) { echt.call(this, (b) => setTimeout(() => ruf(b), 60), ...rest) }
  })
  await seite.goto(s.url)
  await mediathek(seite).setInputFiles(await testfotos(8))
  await seite.locator('dialog').getByRole('button', { name: 'Elegant' }).tap()
  const frueh = await seite.getByText('wird gelesen').isVisible()
  await seite.locator('dialog').getByRole('button', { name: 'Kalt' }).tap()
  await seite.getByText('8 Outfits speichern').tap()
  await seite.getByText('8 Outfits importiert').waitFor()
  const imp = (await abzug(seite)).outfits
  pruefe('„Für alle“ gilt auch für noch nicht gelesene Fotos', frueh && imp.length === 8 && imp.every((o) => o.kategorieIds.length === 1 && o.waerme === 'kalt'))
  await seite.locator('.album').filter({ hasText: 'Elegant' }).tap()
  const kachel = seite.locator('.raster .kachel').first()
  await kachel.locator('img').waitFor()
  const kat = async (n) => { const d = await abzug(seite); const [o] = d.outfits.sort((a, b) => b.erstelltAm - a.erstelltAm); return o.kategorieIds.map((id) => d.kategorien.find((k) => k.id === id).name).sort().join() === n }

  // ── Langes Drücken ──
  let [x, y] = await mitte(kachel)
  await finger('touchStart', x, y)
  await seite.getByRole('heading', { name: 'Kategorien' }).waitFor()
  await finger('touchEnd')
  await seite.waitForTimeout(300)
  pruefe('Langes Drücken öffnet Kategorien und sonst nichts', (await seite.locator('dialog').count()) === 1 && !(await seite.locator('.betrachter').count()))
  await seite.locator('dialog').getByRole('button', { name: 'Sport' }).tap()
  await seite.locator('.ziel[aria-pressed=true]').nth(1).waitFor()
  await bild(seite, '20-kategorien')
  await knopf('Fertig').tap()
  pruefe('Kategorie sofort gespeichert', await kat('Elegant,Sport'))

  await finger('touchStart', x, y + 60)
  for (let i = 1; i <= 8; i++) await finger('touchMove', x, y + 60 - i * 12)
  await seite.waitForTimeout(600)
  await finger('touchEnd')
  pruefe('Scrollen löst nichts aus', (await seite.locator('dialog').count()) === 0)
  await seite.locator('main').last().evaluate((m) => m.scrollTo(0, 0))
  await seite.waitForTimeout(400)

  await kachel.tap()
  await seite.getByText('1 von 8').waitFor()
  await seite.locator('.karte img').first().waitFor()
  await finger('touchStart', 200, 400)
  await seite.getByRole('heading', { name: 'Kategorien' }).waitFor()
  await finger('touchEnd')
  await seite.locator('dialog').getByRole('button', { name: 'Sport' }).tap()
  await seite.waitForTimeout(150)
  pruefe('Auch im großen Foto, Abwählen geht', await kat('Elegant'))
  await knopf('Fertig').tap()

  // ── Zuschneiden ──
  await knopf('Bearbeiten').tap()
  const farbe = (n) => seite.locator('dialog').getByRole('button', { name: n, exact: true }).evaluate((b) => getComputedStyle(b).backgroundColor)
  pruefe('Gewählte Kategorie ist sichtbar markiert', (await farbe('Elegant')) !== (await farbe('Sport')))
  await knopf('Zuschneiden').tap()
  const rahmen = seite.locator('.schnittrahmen')
  await seite.waitForTimeout(500) // Öffnungsanimation
  let [, , b0] = await mitte(rahmen)
  pruefe('Foto im Albumformat startet ganz ausgewählt', Math.abs(b0.width / b0.height - 0.75) < 0.01 && b0.width > 300, JSON.stringify(b0))
  await ziehe(b0.x + b0.width, b0.y + b0.height, b0.x + b0.width - 120, b0.y + b0.height - 160)
  let [, , b1] = await mitte(rahmen)
  pruefe('Ecke zieht im Format', Math.abs(b1.width / b1.height - 0.75) < 0.01 && Math.abs(b0.width - b1.width - 120) < 3)
  await ziehe(b1.x + b1.width / 2, b1.y + b1.height / 2, b1.x + b1.width / 2 + 60, b1.y + b1.height / 2 + 20)
  const [, , b2] = await mitte(rahmen)
  pruefe('Rahmen lässt sich verschieben', Math.abs(b2.x - b1.x - 60) < 3 && Math.abs(b2.y - b1.y - 20) < 3 && Math.abs(b2.width - b1.width) < 1)
  await bild(seite, '21-zuschneiden')
  await knopf('Frei').tap()
  await ziehe(b2.x + b2.width / 2, b2.y + b2.height, b2.x + b2.width / 2, b2.y + b2.height - 100)
  const [, , b3] = await mitte(rahmen)
  pruefe('Frei: Kante einzeln', Math.abs(b2.height - b3.height - 100) < 3 && Math.abs(b2.width - b3.width) < 1)
  await knopf('Übernehmen').tap()
  await seite.locator('.fotozeile img[alt="Geändertes Foto"]').waitFor()
  await bild(seite, '22-bearbeiten')
  pruefe('Vor „Speichern“ bleibt das Foto unverändert', (await foto()).foto.join() === '900,1200')
  await knopf('Zuschneiden').tap()
  await seite.waitForTimeout(400)
  const [, , b4] = await mitte(rahmen)
  pruefe('Erneut öffnen zeigt ganzes Foto mit letztem Rahmen', Math.abs(b4.width - b3.width) < 2 && Math.abs(b4.height - b3.height) < 2)
  await knopf('Übernehmen').tap()
  await knopf('Speichern').tap()
  await knopf('Altes Foto zurück').waitFor()
  const soll = [b3.width / b0.width * 900, b3.height / b0.height * 1200]
  const f = await foto()
  pruefe('Ausschnitt gespeichert, Foto und Vorschau passen', f.foto.every((v, i) => Math.abs(v - soll[i]) < 4) && Math.abs(f.foto[0] / f.foto[1] - f.vorschau[0] / f.vorschau[1]) < 0.01, `${f.foto} ${f.vorschau}`)
  await seite.locator('.karte img').first().waitFor()
  await bild(seite, '23-ergebnis')
  await knopf('Altes Foto zurück').tap()
  await seite.waitForTimeout(300)
  const d = await abzug(seite)
  pruefe('„Altes Foto zurück“ stellt das Foto her', (await foto()).foto.join() === '900,1200' && d.bilder.join() === '8,8')
  pruefe('Keine Fehler in der Konsole', !fehler.length, fehler.join(' | '))
  await ctx.close(); s.zu(); pruefe.ende()
})().catch((e) => { console.error(String(e).slice(0, 700), e.stack.match(/foto.cjs:\d+/)?.[0]); process.exit(1) })
