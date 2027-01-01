// Alltag: hinzufügen, Alben, Album, großes Foto, bearbeiten, stöbern, Kategorien.
const { server, oeffne, testfotos, abzug, pruefer, bild, kamera, mediathek, DIST } = require('./hilfe.cjs')

;(async () => {
  const pruefe = pruefer('Ablauf')
  const s = await server(() => DIST)
  const { ctx, seite, fehler, fremd } = await oeffne({ colorScheme: 'light' })
  seite.setDefaultTimeout(6000)
  const knopf = (name, exact = true) => seite.getByRole('button', { name, exact })
  const album = (name) => seite.locator('.album').filter({ hasText: name })
  // Gedrehtes 12-MP-Querformat: muss hochkant ankommen
  const [foto] = await testfotos(1, { breite: 4032, hoehe: 3024, drehung: 6 })
  await seite.goto(s.url)
  await seite.getByText('Importiere 15 bis 20').waitFor()
  await bild(seite, '01-leer')

  pruefe('Kamera öffnet direkt', (await kamera(seite).getAttribute('capture')) === 'environment' && (await kamera(seite).getAttribute('accept')) === 'image/*')
  await kamera(seite).setInputFiles(foto)
  await knopf('Cozy').waitFor()
  await bild(seite, '02-wohin')
  await knopf('Cozy').dblclick().catch(() => {})
  await seite.getByText('In „Cozy“ gespeichert').waitFor()
  let d = await abzug(seite)
  const katId = (name) => d.kategorien.find((k) => k.name === name)?.id
  pruefe('Ein Tipp speichert, Doppeltipp legt nichts doppelt an', d.outfits.length === 1 && d.outfits[0].kategorieIds.join() === katId('Cozy') && d.bilder.join() === '1,1')
  const masse = await seite.evaluate(async () => {
    const db = await new Promise((ok) => { const r = indexedDB.open('lookbook'); r.onsuccess = () => ok(r.result) })
    const hole = (t) => new Promise((ok) => { const r = db.transaction(t).objectStore(t).getAll(); r.onsuccess = () => ok(r.result[0].daten) })
    const mass = async (t) => { const b = await createImageBitmap(new Blob([await hole(t)])); const c = new OffscreenCanvas(b.width, b.height).getContext('2d'); c.drawImage(b, 0, 0); const [r, , bl] = c.getImageData(b.width / 2, b.height * 0.18, 1, 1).data; return [b.width, b.height, r - bl > 40 ? 'Kopf oben' : 'falsch gedreht'] }
    const r = [await mass('fotos'), await mass('vorschau')]; db.close(); return r
  })
  pruefe('Ausrichtung und Größe richtig', JSON.stringify(masse) === '[[1200,1600,"Kopf oben"],[480,640,"Kopf oben"]]', JSON.stringify(masse))

  // Direkt ergänzen
  await knopf('Ergänzen').tap()
  await knopf('Casual').tap()
  await knopf('Favorit').tap()
  await seite.getByLabel('Notiz').fill('Für kühle Abende')
  await bild(seite, '03-ergaenzen')
  await knopf('Speichern').tap()
  await seite.locator('dialog').waitFor({ state: 'detached' })
  d = await abzug(seite)
  pruefe('Nach dem Speichern ergänzt', d.outfits[0].kategorieIds.length === 2 && d.outfits[0].favorit && d.outfits[0].notiz === 'Für kühle Abende')

  // Verwerfen und neue Kategorie beim Speichern
  const fotos = await testfotos(14)
  await kamera(seite).setInputFiles(fotos[0])
  await knopf('Schließen').tap()
  await knopf('Verwerfen').tap()
  await seite.locator('dialog').first().waitFor({ state: 'detached' })
  await mediathek(seite).setInputFiles(fotos[0])
  await knopf('Neu').tap()
  await seite.getByLabel('Name der Kategorie').fill('Festlich')
  await knopf('Speichern').tap()
  await album('Festlich').waitFor()
  d = await abzug(seite)
  pruefe('Verwerfen speichert nichts, neue Kategorie beim Speichern', d.outfits.length === 2 && d.outfits.some((o) => o.kategorieIds.join() === katId('Festlich')))

  // Import aus einem Album heraus: Kategorie ist vorbelegt
  await album('Elegant').tap()
  await seite.getByText('Noch keine Outfits').waitFor()
  await mediathek(seite).setInputFiles([...fotos.slice(1), { name: 'kaputt.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('nix') }])
  await seite.getByText('13 Outfits speichern').waitFor()
  const dlg = seite.locator('dialog')
  pruefe('Unlesbares Foto wird gemeldet', await dlg.getByText('Ein Foto konnte').isVisible())
  await dlg.locator('.kachel').nth(0).tap()
  await dlg.locator('.kachel').nth(1).tap()
  await dlg.getByRole('button', { name: 'Arbeiten', exact: true }).tap()
  await dlg.getByRole('button', { name: 'Kalt', exact: true }).tap()
  await bild(seite, '04-import')
  await seite.getByText('13 Outfits speichern').tap()
  await seite.getByText('13 Outfits importiert').waitFor()
  d = await abzug(seite)
  const in_ = (name) => d.outfits.filter((o) => o.kategorieIds.includes(katId(name))).length
  pruefe('Import: Album vorbelegt, einzeln ergänzt', in_('Elegant') === 13 && in_('Arbeiten') === 2 && d.outfits.filter((o) => o.waerme === 'kalt').length === 2)
  pruefe('Album zeigt sofort alle', (await seite.locator('.raster .kachel').count()) === 13)
  await bild(seite, '05-album')
  await knopf('Kalt').tap()
  pruefe('Filter im Album', (await seite.locator('.raster .kachel').count()) === 2)
  await knopf('Kalt').tap()

  // Großes Foto: an der richtigen Stelle, weiterwischen, löschen
  await seite.locator('.raster .kachel').nth(4).tap()
  await seite.getByText('5 von 13').waitFor()
  await seite.locator('.karte').nth(4).locator('img').waitFor()
  await bild(seite, '06-foto')
  await seite.locator('.bahn').evaluate((b) => b.scrollTo({ left: 5 * b.clientWidth, behavior: 'instant' }))
  await seite.getByText('6 von 13').waitFor()
  await seite.getByRole('button', { name: 'Favorit' }).last().tap()
  await knopf('Bearbeiten').tap()
  await knopf('Outfit löschen').tap()
  await knopf('Outfit löschen').last().tap()
  await seite.getByText('von 12').waitFor()
  d = await abzug(seite)
  pruefe('Großes Foto: wischen und löschen', d.outfits.length === 14 && d.bilder.join() === '14,14')
  await knopf('Zurück').last().tap()
  await seite.locator('.betrachter').waitFor({ state: 'detached' })

  // Kategorie im Album umbenennen
  await knopf('Kategorie ändern').tap()
  await seite.getByLabel('Name der Kategorie').fill('Abend')
  await knopf('Speichern').tap()
  await seite.getByRole('heading', { name: 'Abend' }).waitFor()
  await knopf('Zurück').tap()
  await album('Abend').waitFor()
  await bild(seite, '07-start')
  const vorschau = await seite.locator('.album').evaluateAll((l) => l.filter((a) => a.querySelector('.albumname')).map((a) => [a.querySelector('.albumname').innerText.replace(/\s+/g, ' '), a.querySelectorAll('.bild').length]))
  pruefe('Alben zeigen höchstens 3 Vorschaubilder', vorschau.find(([n]) => n === 'Abend 12')?.[1] === 3 && vorschau.every(([, n]) => n <= 3), JSON.stringify(vorschau))

  const hoehen = await seite.locator('.collage').evaluateAll((l) => l.map((c) => [Math.round(c.clientWidth), Math.round(c.clientHeight)]))
  pruefe('Alle Albumbilder gleich groß', new Set(hoehen.map(String)).size === 1, String(hoehen[0]))

  // Stöbern
  await knopf('Zufällig stöbern').tap()
  await seite.getByText('1 von 14').waitFor()
  const gesehen = []
  for (let i = 0; i < 14; i++) {
    await seite.locator('.bahn').evaluate((b, n) => b.scrollTo({ left: n * b.clientWidth, behavior: 'instant' }), i)
    await seite.locator('.karte').nth(i).locator('img').waitFor()
    gesehen.push(await seite.locator('.karte').nth(i).locator('img').evaluate(async (x) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await (await fetch(x.src)).arrayBuffer()))].join()))
  }
  await seite.locator('.bahn').evaluate((b) => b.scrollTo({ left: 1e6, behavior: 'instant' }))
  await knopf('Neu mischen').tap()
  await seite.getByText('1 von 14').waitFor()
  pruefe('Stöbern zeigt jedes Outfit genau einmal', new Set(gesehen).size === 14)
  // Zurück führt über das Album „Alle Outfits“ zum Start
  await knopf('Zurück').last().tap()
  await seite.locator('.betrachter').waitFor({ state: 'detached' })
  await seite.goto(`${s.url}#/`)

  // Mehr: Reihenfolge, Kategorie löschen
  await knopf('Mehr').tap()
  await bild(seite, '08-mehr')
  await seite.getByRole('button', { name: 'Kategorien' }).tap()
  await knopf('Abend nach vorn').tap()
  await bild(seite, '09-kategorien')
  await knopf('Cozy').last().tap()
  await knopf('Kategorie löschen').tap()
  await knopf('Kategorie löschen').last().tap()
  await knopf('Cozy nach vorn').waitFor({ state: 'detached' })
  d = await abzug(seite)
  const reihe = [...d.kategorien].sort((a, b) => a.reihenfolge - b.reihenfolge).map((k) => k.name)
  pruefe('Reihenfolge und Löschen, Outfits bleiben', reihe.join() === 'Sport,Abend,Arbeiten,Casual,Festlich' && d.outfits.length === 14, reihe.join())
  await knopf('Schließen').tap()

  // Touch-Flächen und Überlauf
  const schlecht = []
  for (const ort of ['', 'mehr', `album/${katId('Abend')}`, 'album/alle']) {
    await seite.goto(`${s.url}#/${ort}`)
    await seite.waitForTimeout(250)
    schlecht.push(...(await seite.evaluate((o) => [...document.querySelectorAll('button, label:has(input[type=file])')].map((e) => [e.textContent || e.ariaLabel, e.getBoundingClientRect()]).filter(([, r]) => r.width && (r.width < 43.5 || r.height < 43.5)).map(([n, r]) => `${o}/${n}: ${Math.round(r.width)}×${Math.round(r.height)}`), ort)))
    if (await seite.evaluate(() => [...document.querySelectorAll('main')].some((m) => m.scrollWidth > m.clientWidth))) schlecht.push(`${ort} läuft über`)
  }
  pruefe('Touch-Flächen ≥ 44 px, nichts läuft über', !schlecht.length, schlecht.join('; '))

  await seite.emulateMedia({ colorScheme: 'dark' })
  await seite.goto(`${s.url}#/`)
  await seite.waitForSelector('.album img')
  await bild(seite, '10-start-dunkel')
  pruefe('Keine Verbindung nach außen', !fremd.length, fremd.join())
  pruefe('Keine Fehler in der Konsole', !fehler.length, fehler.join(' | '))
  await ctx.close(); s.zu(); pruefe.ende()
})().catch((e) => { console.error(String(e).slice(0, 700), e.stack.match(/ablauf.cjs:\d+/)?.[0]); process.exit(1) })
