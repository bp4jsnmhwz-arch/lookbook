// 300 Outfits mit echten Bildgrößen, CPU vierfach gebremst.
const { server, oeffne, testfotos, pruefer, DIST } = require('./hilfe.cjs')

;(async () => {
  const pruefe = pruefer('300 Outfits')
  const s = await server(() => DIST)
  const { ctx, seite } = await oeffne()
  await seite.goto(s.url)
  await seite.getByText('Importiere 15 bis 20').waitFor()
  const [gross, klein] = await Promise.all([testfotos(10, { breite: 1200, hoehe: 1600 }), testfotos(30, { breite: 480, hoehe: 640 })])
  const b64 = (l) => l.map((f) => f.buffer.toString('base64'))
  await seite.evaluate(async ([gross, klein]) => {
    const puffer = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0)).buffer
    const db = await new Promise((ok) => { const r = indexedDB.open('lookbook'); r.onsuccess = () => ok(r.result) })
    const kat = await new Promise((ok) => { const r = db.transaction('kategorien').objectStore('kategorien').getAllKeys(); r.onsuccess = () => ok(r.result) })
    const tx = db.transaction(['outfits', 'tragen', 'fotos', 'vorschau'], 'readwrite')
    for (let i = 0; i < 300; i++) {
      tx.objectStore('fotos').add({ bildId: `b${i}`, daten: puffer(gross[i % 10]) })
      tx.objectStore('vorschau').add({ bildId: `b${i}`, daten: puffer(klein[i % 30]) })
      tx.objectStore('outfits').add({ id: `o${i}`, bildId: `b${i}`, kategorieIds: [kat[i % 5]], favorit: i % 7 === 0, notiz: '', waerme: ['kalt', 'mild', 'warm'][i % 3], erstelltAm: Date.now() - i * 1000 })
      const d = new Date(); d.setDate(d.getDate() - i)
      tx.objectStore('tragen').add({ id: `t${i}`, outfitId: `o${i}`, datum: d.toLocaleDateString('sv') })
    }
    await new Promise((ok) => (tx.oncomplete = ok)); db.close()
  }, [b64(gross), b64(klein)])
  await seite.reload()
  await seite.waitForSelector('.album img')
  const cdp = await ctx.newCDPSession(seite)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })

  const t0 = Date.now()
  await seite.locator('.album').filter({ hasText: 'Alle Outfits' }).tap()
  await seite.waitForSelector('.raster .kachel img')
  const start = Date.now() - t0
  pruefe('Galerie erscheint zügig', start < 1500, `${start} ms`)

  const messung = await seite.evaluate(async () => {
    const m = [...document.querySelectorAll('main')].at(-1)
    const dauer = []; let maxBilder = 0; let leer = 0; let geprueft = 0; let alt = performance.now()
    await new Promise((ok) => {
      const schritt = (t) => {
        dauer.push(t - alt); alt = t
        m.scrollTop += 60 // rund 3600 px je Sekunde: kräftiges Wischen
        maxBilder = Math.max(maxBilder, m.querySelectorAll('img').length)
        if (dauer.length % 20 === 0) for (const y of [200, 400, 600]) {
          const k = document.elementFromPoint(100, y)?.closest('.kachel')
          if (k) { geprueft++; if (!k.querySelector('img')?.complete) leer++ }
        }
        m.scrollTop + m.clientHeight >= m.scrollHeight - 2 ? ok() : requestAnimationFrame(schritt)
      }
      requestAnimationFrame(schritt)
    })
    dauer.splice(0, 2); dauer.sort((a, b) => a - b)
    return { bilder: dauer.length, median: dauer[dauer.length >> 1], p95: dauer[Math.floor(dauer.length * 0.95)], max: dauer.at(-1), maxBilder, leer, geprueft, kacheln: m.querySelectorAll('.kachel').length }
  })
  const r = (x) => x.toFixed(1)
  pruefe('Flüssig bis ganz unten gescrollt', messung.kacheln === 300 && messung.p95 < 34, `Median ${r(messung.median)} ms, 95 % unter ${r(messung.p95)} ms, Maximum ${r(messung.max)} ms`)
  pruefe('Nur sichtnahe Bilder im Speicher', messung.maxBilder < 60, `höchstens ${messung.maxBilder} von 300`)
  pruefe('Bilder sind beim Scrollen schon da', messung.leer / messung.geprueft < 0.05, `${messung.leer} von ${messung.geprueft} leer`)

  await seite.locator('.raster .kachel').nth(200).scrollIntoViewIfNeeded()
  const vorher = await seite.locator('main').last().evaluate((m) => m.scrollTop)
  await seite.locator('.raster .kachel').nth(200).tap()
  await seite.getByText('201 von 300').waitFor()
  await seite.locator('.karte').nth(200).locator('img').waitFor()
  pruefe('Großes Foto öffnet an der richtigen Stelle', (await seite.locator('.karte img').count()) < 8, `${await seite.locator('.karte img').count()} große Fotos geladen`)
  await seite.getByRole('button', { name: 'Zurück' }).last().tap()
  await seite.locator('.betrachter').waitFor({ state: 'detached' })
  const nachher = await seite.locator('main').last().evaluate((m) => m.scrollTop)
  pruefe('Scrollposition bleibt nach der Detailansicht', vorher === nachher && vorher > 1000, `${vorher} → ${nachher}`)

  await seite.goto(`${s.url}#/mehr`)
  const t2 = Date.now()
  await seite.getByRole('button', { name: 'Backup erstellen' }).tap()
  await seite.getByText('Das Backup ist fertig').waitFor({ timeout: 60_000 })
  pruefe('Backup von 300 Outfits', true, `${Date.now() - t2} ms`)
  await ctx.close(); s.zu(); pruefe.ende()
})().catch((e) => { console.error(e); process.exit(1) })
