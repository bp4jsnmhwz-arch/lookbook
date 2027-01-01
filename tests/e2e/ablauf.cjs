// Alltag: aufnehmen, wieder tragen, Galerie, Kalender, Inspiration, Import, Kategorien.
const { server, oeffne, testfotos, abzug, pruefer, bild, DIST } = require('./hilfe.cjs')

;(async () => {
  const pruefe = pruefer('Ablauf')
  const s = await server(() => DIST)
  const { ctx, seite, fehler, abrufe } = await oeffne({ colorScheme: 'light' })
  seite.setDefaultTimeout(8000)
  // Gedrehtes 12-MP-Querformat: muss hochkant ankommen
  const [foto] = await testfotos(1, { breite: 4032, hoehe: 3024, drehung: 6 })
  await seite.goto(s.url)
  await seite.getByText('Importiere 15 bis 20').waitFor()
  await bild(seite, '01-heute-leer')
  pruefe('Wetter mit gerundetem Standort', abrufe[0]?.includes('latitude=48.1&longitude=11.6'))

  const kamera = seite.locator('.sucher input')
  pruefe('Kamera öffnet direkt', (await kamera.getAttribute('capture')) === 'environment' && (await kamera.getAttribute('accept')) === 'image/*')
  await kamera.setInputFiles(foto)
  await seite.getByText('Wärme vorgeschlagen').waitFor()
  await bild(seite, '02-speichern')
  const knopf = await seite.getByRole('button', { name: 'Speichern' }).boundingBox()
  const chip = await seite.getByRole('button', { name: 'Casual' }).boundingBox()
  pruefe('Kategorie und Speichern ohne Scrollen sichtbar', chip.y > 0 && knopf.y + knopf.height <= 812 - 34)
  // Genau 2 Taps
  await seite.getByRole('button', { name: 'Casual' }).tap()
  await seite.getByRole('button', { name: 'Speichern' }).dblclick().catch(() => {})
  await seite.getByText('Heute erfasst').waitFor()
  let d = await abzug(seite)
  pruefe('2 Taps speichern, Doppeltipp legt nichts doppelt an', d.outfits.length === 1 && d.tragen.length === 1 && d.bilder.join() === '1,1')
  const heute = await seite.evaluate(() => { const x = new Date(); return [x.getFullYear(), x.getMonth() + 1, x.getDate()].map((n) => String(n).padStart(2, '0')).join('-') })
  pruefe('Datum, Temperatur, Wetterlage, Wärme automatisch', d.tragen[0].datum === heute && d.tragen[0].temperatur === 7 && d.tragen[0].wetterlage === 'regen' && d.outfits[0].waerme === 'mild')
  const masse = await seite.evaluate(async () => {
    const db = await new Promise((ok) => { const r = indexedDB.open('lookbook'); r.onsuccess = () => ok(r.result) })
    const hole = (t) => new Promise((ok) => { const r = db.transaction(t).objectStore(t).getAll(); r.onsuccess = () => ok(r.result[0].daten) })
    const mass = async (t) => { const b = await createImageBitmap(new Blob([await hole(t)])); const c = new OffscreenCanvas(b.width, b.height).getContext('2d'); c.drawImage(b, 0, 0); const [r, , bl] = c.getImageData(b.width / 2, b.height * 0.18, 1, 1).data; return [b.width, b.height, r - bl > 40 ? 'Kopf oben' : 'falsch gedreht'] }
    const r = [await mass('fotos'), await mass('vorschau')]; db.close(); return r
  })
  pruefe('Ausrichtung und Größe richtig', JSON.stringify(masse) === '[[1200,1600,"Kopf oben"],[480,640,"Kopf oben"]]', JSON.stringify(masse))
  await seite.waitForSelector('.heute-fotos img')
  await seite.waitForTimeout(300)
  await bild(seite, '03-heute-erfasst')

  // Wieder getragen am selben Tag
  await seite.getByRole('button', { name: 'Wieder getragen' }).tap()
  await seite.locator('dialog .kachel').first().tap()
  await seite.getByText('schon eingetragen').waitFor()
  d = await abzug(seite)
  pruefe('„Wieder getragen“ ohne Doppelung', d.outfits.length === 1 && d.tragen.length === 1)

  // Foto verwerfen nur nach Rückfrage
  await seite.locator('.heute-aktionen input').first().setInputFiles(foto)
  await seite.getByRole('button', { name: 'Schließen' }).tap()
  await seite.getByText('Foto verwerfen?').waitFor()
  await seite.getByRole('button', { name: 'Verwerfen' }).tap()
  pruefe('Verwerfen speichert nichts', (await abzug(seite)).outfits.length === 1)

  // Import: 12 Fotos mit EXIF-Datum
  const jahr = new Date().getFullYear() - 1
  const fotos = await testfotos(12, { datum: (i) => `${jahr}:11:${String(i + 3).padStart(2, '0')} 08:30:00` })
  await seite.locator('nav button').nth(1).tap()
  await seite.locator('.kopfzeile input').setInputFiles([...fotos, { name: 'kaputt.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('nix') }])
  await seite.getByText('12 Outfits speichern').waitFor()
  pruefe('Unlesbares Foto wird gemeldet', await seite.getByText('Ein Foto konnte').isVisible())
  const dlg = seite.locator('dialog')
  await dlg.getByRole('button', { name: 'Cozy', exact: true }).tap()
  await dlg.getByRole('button', { name: 'Kalt', exact: true }).tap()
  await dlg.locator('.kachel').nth(0).tap()
  await dlg.locator('.kachel').nth(1).tap()
  await dlg.getByRole('button', { name: 'Elegant', exact: true }).tap()
  await dlg.getByText('Aufnahmedatum als Tragetag').tap()
  await bild(seite, '04-import')
  await seite.getByText('12 Outfits speichern').tap()
  await seite.getByText('12 Outfits importiert').waitFor()
  d = await abzug(seite)
  const heuteAnzahl = d.tragen.filter((t) => t.datum === heute).length
  pruefe('Import zählt nicht als heute, EXIF nur nach Zustimmung', d.outfits.length === 13 && heuteAnzahl === 1 && d.tragen.length === 3 && d.tragen.some((t) => t.datum === `${jahr}-11-03`), `${d.tragen.length} Einträge`)
  const name = new Map(d.kategorien.map((k) => [k.id, k.name]))
  const mitElegant = d.outfits.filter((o) => o.kategorieIds.some((k) => name.get(k) === 'Elegant'))
  pruefe('Gesammelt und einzeln zugeordnet', mitElegant.length === 2 && d.outfits.filter((o) => o.waerme === 'kalt').length === 12)

  // Galerie und Filter
  await seite.waitForSelector('.raster .kachel img')
  await seite.waitForTimeout(400)
  await bild(seite, '05-galerie')
  const filter = seite.locator('.filter')
  await filter.getByRole('button', { name: 'Elegant' }).tap()
  pruefe('Filter Kategorie', (await seite.locator('.raster .kachel').count()) === 2)
  await filter.getByRole('button', { name: 'Warm' }).tap()
  await seite.getByText('Nichts gefunden').waitFor()
  await seite.getByText('Filter zurücksetzen').tap()

  // Detail: Favorit, bearbeiten, Eintrag ändern
  await seite.locator('.raster .kachel').nth(1).tap()
  await seite.getByRole('button', { name: 'Favorit', exact: true }).tap()
  await seite.getByRole('button', { name: 'Bearbeiten' }).tap()
  await bild(seite, '17-bearbeiten')
  await seite.getByLabel('Notiz').fill('Für kühle Abende')
  await seite.getByRole('button', { name: 'Speichern' }).tap()
  await seite.getByText('Für kühle Abende').waitFor()
  await seite.getByRole('button', { name: 'Ziehe ich heute an' }).tap()
  await seite.getByText('Für heute eingetragen').waitFor()
  await seite.waitForTimeout(400)
  await bild(seite, '06-detail')
  await seite.locator('.liste button').first().tap()
  await seite.getByLabel('Temperatur').fill('-4')
  await seite.getByLabel('Datum').fill(`${jahr}-11-20`)
  await bild(seite, '07-eintrag')
  await seite.getByRole('button', { name: 'Speichern' }).tap()
  await seite.locator('dialog').waitFor({ state: 'detached' })
  d = await abzug(seite)
  pruefe('Favorit, Notiz und Eintrag geändert', d.outfits.some((o) => o.favorit && o.notiz === 'Für kühle Abende') && d.tragen.some((t) => t.datum === `${jahr}-11-20` && t.temperatur === -4))
  await seite.getByRole('button', { name: 'Zurück' }).tap()
  await seite.locator('.ueber').waitFor({ state: 'detached' })

  // Kalender
  await seite.getByRole('button', { name: 'Kalender' }).tap()
  const jetzt = new Date()
  const zurueck = (jetzt.getFullYear() - jahr) * 12 + jetzt.getMonth() - 10
  for (let i = 0; i < zurueck; i++) await seite.getByRole('button', { name: 'Voriger Monat' }).tap()
  await seite.getByText(`November ${jahr}`).waitFor()
  await seite.waitForSelector('.tag img')
  await seite.locator('.tag').nth(9).tap() // 10. November, leer
  await seite.getByText('Vorhandenes Outfit eintragen').tap()
  await seite.locator('dialog .kachel').nth(4).tap()
  await seite.locator('.tag').nth(9).locator('img').waitFor()
  await seite.waitForTimeout(300)
  await bild(seite, '08-kalender')
  await seite.locator('.tag').nth(9).tap()
  await seite.locator('.detail').waitFor()
  pruefe('Kalender: Nachtragen und Tippen öffnet Outfit', seite.url().includes(`tag=${jahr}-11-10`))
  await seite.getByRole('button', { name: 'ändern' }).tap()
  await seite.getByRole('button', { name: 'Ändern', exact: true }).tap()
  await seite.getByRole('button', { name: 'Anderes Outfit' }).tap()
  await seite.locator('dialog .kachel').nth(6).tap()
  await seite.getByRole('button', { name: 'Speichern' }).tap()
  const vorher = d
  d = await abzug(seite)
  pruefe('Kalender: Eintrag auf anderes Outfit geändert', d.tragen.length === vorher.tragen.length + 1 && d.outfits.length === 13)
  await seite.locator('dialog').getByRole('button', { name: 'Schließen' }).tap()
  await seite.getByRole('button', { name: 'Zurück' }).tap()

  // Inspirier mich
  await seite.getByRole('button', { name: 'Heute', exact: true }).last().tap()
  await seite.getByRole('button', { name: 'Inspirier mich' }).tap()
  await seite.waitForSelector('.karte img')
  await seite.waitForTimeout(400)
  await bild(seite, '09-inspiration')
  const gesehen = []
  const anzahl = await seite.locator('.karte:not(.ende)').count()
  for (let i = 0; i < anzahl; i++) {
    await seite.locator('.bahn').evaluate((b, n) => b.scrollTo({ left: n * b.clientWidth, behavior: 'instant' }), i)
    await seite.locator('.karte').nth(i).locator('img').waitFor()
    gesehen.push(await seite.locator('.karte').nth(i).locator('img').evaluate(async (x) => { const b = await (await fetch(x.src)).arrayBuffer(); return [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].join() }))
  }
  pruefe('Eine Runde zeigt jedes Outfit genau einmal', anzahl === 13 && new Set(gesehen).size === 13)
  await seite.locator('.bahn').evaluate((b) => b.scrollTo({ left: 1e6, behavior: 'instant' }))
  await seite.getByText('Neu mischen').tap()
  await seite.locator('.inspirieren header').getByRole('button', { name: 'Elegant' }).tap()
  await seite.waitForFunction(() => document.querySelectorAll('.karte:not(.ende)').length === 2)
  const vorAnziehen = (await abzug(seite)).tragen.length
  await seite.getByRole('button', { name: 'Ziehe ich heute an' }).tap()
  await seite.locator('.inspirieren').waitFor({ state: 'detached' })
  d = await abzug(seite)
  pruefe('„Ziehe ich heute an“ legt Eintrag an', d.tragen.length === vorAnziehen + 1 && d.outfits.length === 13)

  // Kategorien
  await seite.getByRole('button', { name: 'Mehr' }).tap()
  await seite.waitForTimeout(300)
  await bild(seite, '10-mehr')
  await seite.getByRole('button', { name: 'Kategorien' }).tap()
  await seite.getByRole('button', { name: 'Neue Kategorie' }).tap()
  await seite.getByLabel('Name der Kategorie').fill('Übergang')
  await seite.getByRole('button', { name: 'Speichern' }).tap()
  await seite.getByRole('button', { name: 'Cozy' }).tap()
  await seite.getByRole('button', { name: 'Kategorie löschen' }).tap()
  await seite.getByRole('button', { name: 'Kategorie löschen' }).last().tap()
  await seite.getByRole('button', { name: 'Cozy' }).waitFor({ state: 'detached' })
  d = await abzug(seite)
  pruefe('Kategorie anlegen und löschen, Outfits bleiben', d.kategorien.some((k) => k.name === 'Übergang') && d.outfits.length === 13 && !d.outfits.some((o) => o.kategorieIds.some((k) => !d.kategorien.find((x) => x.id === k))))
  await seite.getByRole('button', { name: 'Schließen' }).tap()
  await seite.getByRole('button', { name: 'Erinnerung' }).tap()
  await seite.waitForTimeout(300)
  await bild(seite, '11-erinnerung')
  await seite.getByRole('button', { name: 'Schließen' }).tap()

  // Touch-Flächen auf allen vier Tabs
  const zuKlein = []
  for (const tab of ['heute', 'outfits', 'kalender', 'mehr']) {
    await seite.locator('nav button').nth(['heute', 'outfits', 'kalender', 'mehr'].indexOf(tab)).tap()
    await seite.waitForTimeout(200)
    zuKlein.push(...(await seite.evaluate((t) => [...document.querySelectorAll('button, label:has(input[type=file])')].map((e) => [t, e.textContent || e.ariaLabel, e.getBoundingClientRect()]).filter(([, , r]) => r.width && (r.width < 43.5 || r.height < 43.5)).map(([t, n, r]) => `${t}/${n}: ${Math.round(r.width)}×${Math.round(r.height)}`), tab)))
    const breite = await seite.evaluate(() => document.querySelector('main').scrollWidth)
    if (breite > 402) zuKlein.push(`${tab} läuft seitlich über: ${breite}`)
  }
  pruefe('Touch-Flächen ≥ 44 px, nichts läuft über', zuKlein.length === 0, zuKlein.join('; '))

  // Dunkelmodus
  await seite.emulateMedia({ colorScheme: 'dark' })
  await seite.locator('nav button').nth(0).tap()
  await seite.waitForTimeout(400)
  await bild(seite, '12-heute-dunkel')
  await seite.locator('nav button').nth(1).tap()
  await seite.waitForTimeout(400)
  await bild(seite, '13-galerie-dunkel')

  // Löschen mit Bestätigung
  await seite.locator('.raster .kachel').first().tap()
  await seite.getByRole('button', { name: 'Bearbeiten' }).tap()
  await seite.getByRole('button', { name: 'Löschen' }).tap()
  await seite.getByRole('button', { name: 'Outfit löschen' }).tap()
  await seite.getByText('Outfit gelöscht').waitFor()
  d = await abzug(seite)
  const ids = new Set(d.outfits.map((o) => o.id))
  pruefe('Löschen entfernt Outfit, Einträge und Bilder', d.outfits.length === 12 && d.bilder.join() === '12,12' && d.tragen.every((t) => ids.has(t.outfitId)))
  pruefe('Keine Fehler in der Konsole', fehler.length === 0, fehler.join(' | '))
  await ctx.close(); s.zu(); pruefe.ende()
})().catch((e) => { console.error(e); process.exit(1) })
