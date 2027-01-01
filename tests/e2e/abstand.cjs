// Installierte App, in der iOS oben keinen Abstand meldet: Nichts darf unter der Statusleiste (62 px) liegen.
const { server, oeffne, testfotos, pruefer, bild, mediathek, DIST } = require('./hilfe.cjs')
const LEISTE = 62

;(async () => {
  const pruefe = pruefer('Abstand')
  const s = await server(() => DIST)
  const { ctx, seite, fehler } = await oeffne({
    colorScheme: 'light',
    viewport: { width: 402, height: 874 },
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
  })
  seite.setDefaultTimeout(6000)
  const knopf = (name) => seite.getByRole('button', { name, exact: true })
  await seite.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))
  // Nachgezeichnete Uhr und Dynamic Island, nur für die Bildschirmfotos
  await seite.addInitScript(() => addEventListener('DOMContentLoaded', () => {
    const d = document.createElement('div')
    d.style.cssText = 'position:fixed;inset:0 0 auto;height:62px;z-index:99;pointer-events:none;font:600 17px system-ui;padding:21px 0 0 52px'
    d.innerHTML = '9:41<i style="position:absolute;left:138px;top:14px;width:126px;height:37px;border-radius:19px;background:#000"></i>'
    document.body.append(d)
  }))
  const oben = (ort) => ort.evaluate((e) => Math.round(e.getBoundingClientRect().top))
  /** Oberste sichtbare Stelle, an der unterhalb der Leiste etwas aus dem Scrollbereich erscheint */
  const scrollOben = () => seite.locator('main').last().evaluate((m) => (m.scrollTo(0, 400), Math.round(m.getBoundingClientRect().top)))

  await seite.goto(s.url)
  await mediathek(seite).setInputFiles(await testfotos(12))
  await seite.waitForTimeout(400)
  const import_ = await oben(seite.getByRole('heading', { name: 'Importieren' }))
  await seite.locator('dialog').getByRole('button', { name: 'Elegant' }).tap()
  await seite.getByText('12 Outfits speichern').tap()
  await seite.getByText('12 Outfits importiert').waitFor()
  const start = await oben(seite.getByRole('heading', { name: 'Lookbook' }))
  await seite.locator('.album img').first().waitFor()
  await bild(seite, '30-start')
  const startGescrollt = await scrollOben()
  await seite.locator('main').evaluate((m) => m.scrollTo(0, 0))
  await seite.locator('.album').filter({ hasText: 'Elegant' }).tap()
  const album = await oben(seite.getByRole('heading', { name: 'Elegant' }))
  const albumGescrollt = await scrollOben()
  await seite.waitForTimeout(200)
  await bild(seite, '31-album-gescrollt')
  await seite.locator('main').last().evaluate((m) => m.scrollTo(0, 0))
  await seite.locator('.raster .kachel').first().tap()
  const foto = await oben(seite.locator('.betrachter .rund').first())
  await seite.locator('.karte img').first().waitFor()
  await bild(seite, '32-foto')
  await knopf('Bearbeiten').tap()
  await knopf('Zuschneiden').tap()
  await seite.waitForTimeout(400)
  const schnitt = await oben(seite.getByRole('heading', { name: 'Zuschneiden' }))
  await seite.goto(`${s.url}#/mehr`)
  await seite.reload()
  const mehr = await oben(seite.getByRole('heading', { name: 'Mehr' }))
  await bild(seite, '33-mehr')
  const alle = { start, startGescrollt, album, albumGescrollt, foto, schnitt, mehr, import_ }
  pruefe('Alles beginnt unter der Statusleiste', Object.values(alle).every((y) => y >= LEISTE), JSON.stringify(alle))
  pruefe('Abstand nicht doppelt', Object.values(alle).every((y) => y <= LEISTE + 24))
  pruefe('Keine Fehler in der Konsole', !fehler.length, fehler.join(' | '))
  await ctx.close(); s.zu(); pruefe.ende()
})().catch((e) => { console.error(String(e).slice(0, 700), e.stack.match(/abstand.cjs:\d+/)?.[0]); process.exit(1) })
