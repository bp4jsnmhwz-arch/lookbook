import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { zipSync } from 'fflate'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as a from '../src/daten/aktionen'
import { backupFaellig, erstelleBackup, oeffneBackup, stelleWiederHer } from '../src/daten/backup'
import { zielgroesse } from '../src/daten/bild'
import { eingepasst, greife, KACHELFORMAT, ziehe } from '../src/daten/zuschnitt'
import { alsTag, istTag, tageZwischen, vorWieLange } from '../src/daten/datum'
import { db, LookbookDB, schreibe, STARTKATEGORIEN } from '../src/daten/db'

const bild = (text: string) => ({ foto: new Blob([`gross-${text}`]), vorschau: new Blob([`klein-${text}`]) })
const angaben = { kategorieIds: [], favorit: false, notiz: '' }

async function anlegen(text: string, datum?: string, mehr = {}) {
  const [id] = await a.legeOutfitsAn([{ bild: bild(text), angaben: { ...angaben, ...mehr } }])
  if (datum) await trage(id!, datum)
  return id!
}

/** Trage-Einträge stammen nur noch aus Version 1.0 und müssen trotzdem erhalten bleiben. */
const trage = (outfitId: string, datum: string) =>
  db.tragen.add({ id: crypto.randomUUID(), outfitId, datum, temperatur: -3, wetterlage: 'regen' })

/** Gesamter Inhalt ohne die internen bildIds, Fotos als Text. */
async function abzug() {
  const text = (b?: { daten: ArrayBuffer }) => new TextDecoder().decode(b!.daten)
  const outfits = await db.outfits.orderBy('id').toArray()
  return {
    kategorien: await db.kategorien.orderBy('id').toArray(),
    tragen: await db.tragen.orderBy('id').toArray(),
    outfits: await Promise.all(
      outfits.map(async ({ bildId, ...rest }) => ({
        ...rest,
        foto: text(await db.fotos.get(bildId)),
        vorschau: text(await db.vorschau.get(bildId)),
      })),
    ),
    bilder: [await db.fotos.count(), await db.vorschau.count()],
  }
}

beforeEach(async () => {
  await db.open()
  await a.loescheAlles()
})

describe('Datum', () => {
  it('nutzt lokale Zeit statt UTC', () => {
    // 00:30 Uhr in Berlin ist in UTC noch der Vortag
    expect(alsTag(new Date('2026-07-09T22:30:00Z'))).toBe('2026-07-10')
  })
  it('zählt Tage über die Zeitumstellung richtig', () => {
    expect(tageZwischen('2026-03-28', '2026-03-30')).toBe(2)
    expect(tageZwischen('2026-10-24', '2026-10-26')).toBe(2)
    expect(vorWieLange('2026-03-29', '2026-03-30')).toBe('gestern')
  })
  it('weist ungültige Tage ab', () => {
    expect(istTag('2026-02-30')).toBe(false)
  })
})

describe('Bild', () => {
  it('verkleinert, aber vergrößert nie', () => {
    expect(zielgroesse(4284, 5712, 1600)).toEqual({ breite: 1200, hoehe: 1600 })
    expect(zielgroesse(800, 600, 1600)).toEqual({ breite: 800, hoehe: 600 })
  })
})

describe('Outfits', () => {
  it('startet mit den fünf Kategorien', async () => {
    const namen = (await db.kategorien.orderBy('reihenfolge').toArray()).map((k) => k.name)
    expect(namen).toEqual(STARTKATEGORIEN)
  })
  it('speichert eine frei gewählte Reihenfolge, Unbekanntes ans Ende', async () => {
    const k = (await db.kategorien.orderBy('reihenfolge').toArray()).map((x) => x.id)
    await a.ordneKategorien([k[4]!, 'weg', k[1]!, k[0]!])
    const neu = await db.kategorien.orderBy('reihenfolge').toArray()
    expect(neu.map((x) => x.id)).toEqual([k[4], k[1], k[0], k[2], k[3]])
    expect(neu.map((x) => x.reihenfolge)).toEqual([0, 1, 2, 3, 4])
  })

  it('ändert die Reihenfolge der Kategorien', async () => {
    const k = await db.kategorien.orderBy('reihenfolge').toArray()
    await a.verschiebeKategorie(k[2]!.id, -1)
    await a.verschiebeKategorie(k[0]!.id, -1)
    await a.verschiebeKategorie(k[4]!.id, 1)
    const namen = (await db.kategorien.orderBy('reihenfolge').toArray()).map((x) => x.name)
    expect(namen).toEqual(['Sport', 'Elegant', 'Cozy', 'Arbeiten', 'Casual'])
  })
  it('behält Outfits beim Löschen einer Kategorie', async () => {
    const [k1, k2] = await db.kategorien.orderBy('reihenfolge').toArray()
    const outfitId = await anlegen('a', undefined, { kategorieIds: [k1!.id, k2!.id] })
    await a.loescheKategorie(k1!.id)
    expect((await db.outfits.get(outfitId))!.kategorieIds).toEqual([k2!.id])
  })
  it('verhindert doppelte Kategorienamen', async () => {
    await expect(a.legeKategorieAn(' sport ')).rejects.toThrow('gibt es schon')
    await expect(a.legeKategorieAn('  ')).rejects.toThrow('Namen')
  })
  it('löscht ein Outfit samt Einträgen und Bildern', async () => {
    const outfitId = await anlegen('a', '2026-05-01')
    await anlegen('b', '2026-05-01')
    await a.loescheOutfit(outfitId)
    expect((await abzug()).bilder).toEqual([1, 1])
    expect(await db.tragen.count()).toBe(1)
  })
  it('ersetzt ein Foto ohne Rest', async () => {
    const outfitId = await anlegen('alt')
    await a.ersetzeFoto(outfitId, bild('neu'))
    const s = await abzug()
    expect(s.outfits[0]!.foto).toBe('gross-neu')
    expect(s.bilder).toEqual([1, 1])
  })
})

describe('Backup', () => {
  async function fuelle() {
    const kat = await a.legeKategorieAn('Größe & Übergang')
    for (let i = 0; i < 8; i++) {
      const o = await anlegen(`bild${i}`, `2026-04-0${i + 1}`, {
        kategorieIds: i % 2 ? [kat] : [],
        favorit: i % 3 === 0,
        notiz: i ? `Notiz äöüß ${i}` : '',
        ...(i % 2 && { waerme: 'mild' }),
      })
      await trage(o, '2026-04-20')
    }
  }

  it('Export → alles löschen → Wiederherstellen ergibt exakt denselben Stand', async () => {
    await fuelle()
    const vorher = await abzug()
    const datei = await erstelleBackup()
    await a.loescheAlles()
    expect(await db.outfits.count()).toBe(0)
    await stelleWiederHer(await oeffneBackup(datei))
    expect(await abzug()).toEqual(vorher)
  })
  it('ersetzt vorhandene Daten vollständig', async () => {
    await fuelle()
    const vorher = await abzug()
    const datei = await erstelleBackup()
    await anlegen('spaeter', '2026-06-01')
    await stelleWiederHer(await oeffneBackup(datei))
    expect(await abzug()).toEqual(vorher)
  })
  it('lässt bei einem beschädigten Foto alles beim Alten', async () => {
    await fuelle()
    const bytes = new Uint8Array(await (await erstelleBackup()).arrayBuffer())
    const text = new TextDecoder('latin1').decode(bytes)
    bytes[text.lastIndexOf('gross-bild')]! ^= 1
    await a.loescheAlles()
    await anlegen('aktuell', '2026-06-01')
    const vorher = await abzug()
    const geoeffnet = await oeffneBackup(new Blob([bytes]))
    await expect(stelleWiederHer(geoeffnet)).rejects.toThrow('beschädigt')
    expect(await abzug()).toEqual(vorher)
  })
  it('weist fremde, abgeschnittene und neuere Dateien ab', async () => {
    await fuelle()
    const datei = await erstelleBackup()
    const fremd = (inhalt: object) =>
      new Blob([new Uint8Array(zipSync({ 'backup.json': new TextEncoder().encode(JSON.stringify(inhalt)) }))])
    await expect(oeffneBackup(new Blob(['hallo']))).rejects.toThrow('ZIP')
    await expect(oeffneBackup(datei.slice(0, datei.size - 50))).rejects.toThrow('ZIP')
    await expect(oeffneBackup(fremd({ foo: 1 }))).rejects.toThrow('kein Lookbook')
    await expect(oeffneBackup(fremd({ format: 'lookbook-backup', version: 99, erstelltAm: 1 }))).rejects.toThrow('neueren')
  })
  it('räumt Reste einer abgebrochenen Wiederherstellung auf', async () => {
    await anlegen('a')
    await db.fotos.add({ bildId: 'rest', daten: new ArrayBuffer(1) })
    await schreibe('wiederherstellungOffen', true)
    await a.raeumeBilderAuf()
    expect((await abzug()).bilder).toEqual([1, 1])
  })
  it('erinnert nach 30 Tagen', () => {
    const t = 86_400_000
    expect(backupFaellig(undefined, 0, undefined)).toBe(false)
    expect(backupFaellig(undefined, 3, 0, 5 * t)).toBe(false)
    expect(backupFaellig(undefined, 3, 0, 31 * t)).toBe(true)
    expect(backupFaellig(undefined, 15, 0, t)).toBe(true)
    expect(backupFaellig(0, 15, 0, 30 * t)).toBe(false)
    expect(backupFaellig(0, 15, 0, 31 * t)).toBe(true)
  })
})

describe('Datenbank-Update', () => {
  it('behält alle Daten, wenn eine spätere Version Tabellen ergänzt', async () => {
    await anlegen('a', '2026-05-01')
    const vorher = await abzug()
    db.close()
    class Spaeter extends LookbookDB {
      constructor() {
        super()
        this.version(2).stores({ reisen: 'id, von', wuensche: 'id' })
      }
    }
    const neu = new Spaeter()
    await neu.open()
    expect(neu.verno).toBe(2)
    expect(await neu.table('reisen').count()).toBe(0)
    expect(await neu.outfits.count()).toBe(vorher.outfits.length)
    expect(await neu.tragen.toArray()).toEqual(vorher.tragen)
    expect(await neu.fotos.count()).toBe(1)
    neu.close()
    await Dexie.delete('lookbook')
  })
})

vi.setConfig({ testTimeout: 10_000 })

describe('Zuschneiden', () => {
  const flaeche = { b: 300, h: 400 }
  const r = { x: 50, y: 50, b: 150, h: 200 }

  it('passt das Albumformat mittig ein', () => {
    expect(eingepasst({ x: 0, y: 0, b: 400, h: 300 }, KACHELFORMAT)).toEqual({ x: 87.5, y: 0, b: 225, h: 300 })
  })

  it('erkennt Ecke, Fläche und daneben', () => {
    expect(greife(r, 55, 45, 28)).toEqual({ links: true, rechts: false, oben: true, unten: false })
    expect(greife(r, 125, 150, 28)).toEqual({ links: false, rechts: false, oben: false, unten: false })
    expect(greife(r, 290, 390, 28)).toBeNull()
  })

  it('bleibt bei jeder Bewegung im Foto, im Format und groß genug', () => {
    const wahl = [true, false]
    for (const links of wahl)
      for (const oben of wahl)
        for (const rechts of wahl)
          for (const unten of wahl)
            for (const dx of [-999, -40, 0, 25, 999])
              for (const dy of [-999, -40, 0, 25, 999])
                for (const format of [undefined, KACHELFORMAT]) {
                  if ((links && rechts) || (oben && unten)) continue
                  const n = ziehe(r, { links, oben, rechts, unten }, dx, dy, flaeche, 90, format)
                  expect(n.x).toBeGreaterThanOrEqual(-1e-9)
                  expect(n.y).toBeGreaterThanOrEqual(-1e-9)
                  expect(n.x + n.b).toBeLessThanOrEqual(300 + 1e-9)
                  expect(n.y + n.h).toBeLessThanOrEqual(400 + 1e-9)
                  expect(Math.min(n.b, n.h)).toBeGreaterThanOrEqual(90 - 1e-9)
                  if (format) expect(n.b / n.h).toBeCloseTo(format)
                }
  })
})

it('legt mehrere Outfits gemeinsam in eine Kategorie, ohne andere Angaben zu ändern', async () => {
  const [k, l] = (await db.kategorien.orderBy('reihenfolge').toArray()).map((x) => x.id)
  const eins = await anlegen('1', undefined, { kategorieIds: [l!], notiz: 'bleibt' })
  const zwei = await anlegen('2', undefined, { kategorieIds: [k!] })
  const drei = await anlegen('3', undefined, { kategorieIds: [] })
  await db.outfits.update(eins, { waerme: 'kalt' }) // Altbestand aus früheren Versionen
  const kat = async (id: string) => (await db.outfits.get(id))!.kategorieIds
  await a.setzeKategorie([eins, zwei], k!, true)
  expect([await kat(eins), await kat(zwei), await kat(drei)]).toEqual([[l, k], [k], []])
  await a.setzeKategorie([eins, zwei], k!, false)
  expect([await kat(eins), await kat(zwei), await kat(drei)]).toEqual([[l], [], []])
  expect(await db.outfits.get(eins)).toMatchObject({ notiz: 'bleibt', waerme: 'kalt' })
})
