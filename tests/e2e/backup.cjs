// Export, alles löschen, wiederherstellen: über die Oberfläche, mit Prüfsummen verglichen.
const { execFileSync } = require('node:child_process')
const { mkdtempSync, readFileSync } = require('node:fs')
const { join } = require('node:path')
const { tmpdir } = require('node:os')
const { server, oeffne, testfotos, abzug, pruefer, bild, mediathek, DIST } = require('./hilfe.cjs')

;(async () => {
  const pruefe = pruefer('Backup')
  const s = await server(() => DIST)
  const { ctx, seite, fehler } = await oeffne()
  seite.setDefaultTimeout(10_000)
  const fotos = await testfotos(20)
  await seite.goto(s.url)
  await mediathek(seite).setInputFiles(fotos)
  await seite.getByText('20 Outfits speichern').waitFor()
  await seite.locator('dialog').getByRole('button', { name: 'Elegant' }).tap()
  await seite.getByText('20 Outfits speichern').tap()
  await seite.getByText('Noch kein Backup').waitFor()
  pruefe('Hinweis auf fehlendes Backup', true)
  // Trage-Einträge aus Version 1.0 müssen Export und Wiederherstellung überstehen
  await seite.evaluate(async () => {
    const db = await new Promise((ok) => { const r = indexedDB.open('lookbook'); r.onsuccess = () => ok(r.result) })
    const ids = await new Promise((ok) => { const r = db.transaction('outfits').objectStore('outfits').getAllKeys(); r.onsuccess = () => ok(r.result) })
    const tx = db.transaction('tragen', 'readwrite')
    ids.slice(0, 5).forEach((outfitId, i) => tx.objectStore('tragen').add({ id: `t${i}`, outfitId, datum: '2026-12-24', temperatur: 3 }))
    await new Promise((ok) => (tx.oncomplete = ok)); db.close()
  })
  const vorher = await abzug(seite)

  await seite.getByText('Noch kein Backup').tap()
  await seite.getByText('Das Backup ist fertig').waitFor()
  await bild(seite, '15-backup')
  const [ladung] = await Promise.all([seite.waitForEvent('download'), seite.getByRole('button', { name: 'Herunterladen' }).tap()])
  const pfad = join(mkdtempSync(join(tmpdir(), 'lookbook-zip-')), ladung.suggestedFilename())
  await ladung.saveAs(pfad)
  const test = execFileSync('unzip', ['-t', pfad]).toString()
  pruefe('ZIP ist für andere Programme lesbar', test.includes('No errors') && test.split('\n').filter((z) => z.includes('OK')).length === 41, ladung.suggestedFilename())
  await seite.getByText('Noch kein Backup').waitFor({ state: 'detached' })

  const loesche = async () => {
    await seite.getByRole('button', { name: 'Mehr', exact: true }).tap()
    await seite.getByRole('button', { name: 'Alle Daten löschen' }).tap()
    await seite.getByRole('button', { name: 'Endgültig löschen' }).tap()
    await seite.getByText('Alle Daten sind gelöscht').waitFor()
  }
  await loesche()
  const leer = await abzug(seite)
  pruefe('Alles gelöscht', leer.outfits.length + leer.tragen.length === 0 && leer.bilder.join() === '0,0')

  const eingabe = seite.locator('.menue input[accept*=zip]')
  await eingabe.setInputFiles(pfad)
  await seite.getByText('mit 20 Outfits').waitFor()
  await seite.getByRole('button', { name: 'Wiederherstellen', exact: true }).tap()
  await seite.getByText('20 Outfits wiederhergestellt').waitFor()
  const nachher = await abzug(seite)
  pruefe('Wiederherstellung bringt alles zurück, Foto für Foto gleich', JSON.stringify(nachher) === JSON.stringify(vorher))

  // Teilen-Menü: Abbruch zählt nicht als Backup, Erfolg schon
  await seite.evaluate(() => {
    window.geteilt = []
    navigator.canShare = () => true
    navigator.share = async ({ files }) => {
      window.geteilt.push([files[0].name, files[0].type, navigator.userActivation.isActive])
      if (window.geteilt.length === 1) throw new DOMException('abgebrochen', 'AbortError')
    }
  })
  const stand = () => seite.evaluate(async () => {
    const db = await new Promise((ok) => { const r = indexedDB.open('lookbook'); r.onsuccess = () => ok(r.result) })
    const r = await new Promise((ok) => { const q = db.transaction('einstellungen').objectStore('einstellungen').get('letztesBackup'); q.onsuccess = () => ok(q.result.wert) })
    db.close(); return r
  })
  const alt = await stand()
  await seite.getByRole('button', { name: 'Backup erstellen' }).tap()
  const sichern = seite.getByRole('button', { name: 'In Dateien sichern' })
  await sichern.tap()
  const nachAbbruch = await stand()
  await sichern.tap()
  await seite.getByText('Backup gesichert').waitFor()
  const geteilt = await seite.evaluate(() => window.geteilt)
  pruefe('Teilen-Menü bekommt die ZIP direkt nach dem Tipp, Abbruch zählt nicht', nachAbbruch === alt && (await stand()) > alt && geteilt.every(([n, t, aktiv]) => n.endsWith('.zip') && t === 'application/zip' && aktiv))

  // Warnung und Abbruch bei vorhandenen Daten
  await eingabe.setInputFiles(pfad)
  await seite.getByText('überschrieben').waitFor()
  await bild(seite, '16-warnung')
  await seite.getByRole('button', { name: 'Abbrechen' }).tap()
  // Beschädigte Datei
  const kaputt = readFileSync(pfad); kaputt[Math.floor(kaputt.length / 2)] ^= 255
  await eingabe.setInputFiles({ name: 'kaputt.zip', mimeType: 'application/zip', buffer: kaputt })
  await seite.getByRole('button', { name: 'Überschreiben und wiederherstellen' }).tap()
  await seite.getByText('bisherigen Daten sind unverändert').waitFor()
  pruefe('Beschädigtes Backup ändert nichts', JSON.stringify(await abzug(seite)) === JSON.stringify(vorher))
  pruefe('Keine Fehler in der Konsole', fehler.length === 0, fehler.join(' | '))
  await ctx.close(); s.zu(); pruefe.ende()
})().catch((e) => { console.error(e); process.exit(1) })
