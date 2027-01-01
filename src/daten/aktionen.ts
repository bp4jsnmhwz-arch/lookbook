import { db, lies, neueId, startkategorien } from './db'
import type { Bild } from './bild'
import type { Kategorie, Outfit, Tag, Tragen, Waerme, Wetterlage } from './typen'

export interface OutfitAngaben {
  kategorieIds: string[]
  favorit: boolean
  notiz: string
  waerme?: Waerme
}

export interface WetterAngaben {
  temperatur?: number
  wetterlage?: Wetterlage
}

export interface NeuesOutfit {
  bild: Bild
  angaben: OutfitAngaben
  /** Nur gesetzt, wenn das Outfit an diesem Tag getragen wurde. */
  getragen?: { datum: Tag } & WetterAngaben
}

const nurGesetzt = (w: WetterAngaben): WetterAngaben => ({
  ...(w.temperatur !== undefined && { temperatur: w.temperatur }),
  ...(w.wetterlage !== undefined && { wetterlage: w.wetterlage }),
})

/** Legt Outfits samt Fotos an, entweder alle oder keines. */
export async function legeOutfitsAn(neue: NeuesOutfit[]): Promise<{ outfitId: string; tragenId?: string }[]> {
  const jetzt = Date.now()
  const saetze = await Promise.all(
    neue.map(async (n) => ({
      ...n,
      foto: await n.bild.foto.arrayBuffer(),
      vorschau: await n.bild.vorschau.arrayBuffer(),
    })),
  )
  return db.transaction('rw', db.outfits, db.tragen, db.fotos, db.vorschau, async () => {
    const ergebnis: { outfitId: string; tragenId?: string }[] = []
    for (const [i, n] of saetze.entries()) {
      const bildId = neueId()
      const outfitId = neueId()
      await db.fotos.add({ bildId, daten: n.foto })
      await db.vorschau.add({ bildId, daten: n.vorschau })
      await db.outfits.add({
        id: outfitId,
        bildId,
        ...n.angaben,
        // Absteigend, damit importierte Fotos in gewählter Reihenfolge erscheinen.
        erstelltAm: jetzt - i,
      })
      let tragenId: string | undefined
      if (n.getragen) {
        tragenId = neueId()
        await db.tragen.add({ id: tragenId, outfitId, datum: n.getragen.datum, ...nurGesetzt(n.getragen) })
      }
      ergebnis.push({ outfitId, tragenId })
    }
    return ergebnis
  })
}

export const aendereOutfit = (id: string, angaben: Partial<OutfitAngaben>) => db.outfits.update(id, angaben)

export async function ersetzeFoto(outfitId: string, bild: Bild) {
  const [foto, vorschau] = await Promise.all([bild.foto.arrayBuffer(), bild.vorschau.arrayBuffer()])
  await db.transaction('rw', db.outfits, db.fotos, db.vorschau, async () => {
    const outfit = await db.outfits.get(outfitId)
    if (!outfit) return
    const bildId = neueId()
    await db.fotos.add({ bildId, daten: foto })
    await db.vorschau.add({ bildId, daten: vorschau })
    await db.outfits.update(outfitId, { bildId })
    await db.fotos.delete(outfit.bildId)
    await db.vorschau.delete(outfit.bildId)
  })
}

export async function loescheOutfit(id: string) {
  await db.transaction('rw', db.outfits, db.tragen, db.fotos, db.vorschau, async () => {
    const outfit = await db.outfits.get(id)
    if (!outfit) return
    await db.tragen.where('outfitId').equals(id).delete()
    await db.fotos.delete(outfit.bildId)
    await db.vorschau.delete(outfit.bildId)
    await db.outfits.delete(id)
  })
}

/** Höchstens ein Eintrag pro Outfit und Tag. „neu“ ist false, wenn es ihn schon gab. */
export async function trageEin(
  outfitId: string,
  datum: Tag,
  wetter: WetterAngaben = {},
): Promise<{ id: string; neu: boolean }> {
  return db.transaction('rw', db.outfits, db.tragen, async () => {
    if (!(await db.outfits.get(outfitId))) throw new Error('Dieses Outfit gibt es nicht mehr.')
    const vorhanden = await db.tragen.where('[outfitId+datum]').equals([outfitId, datum]).first()
    if (vorhanden) return { id: vorhanden.id, neu: false }
    const id = neueId()
    await db.tragen.add({ id, outfitId, datum, ...nurGesetzt(wetter) })
    return { id, neu: true }
  })
}

/** Gibt false zurück, wenn das Outfit an dem Tag schon eingetragen ist. */
export async function aendereTragen(eintrag: Tragen): Promise<boolean> {
  return db.transaction('rw', db.tragen, async () => {
    const gleiche = await db.tragen.where('[outfitId+datum]').equals([eintrag.outfitId, eintrag.datum]).toArray()
    if (gleiche.some((e) => e.id !== eintrag.id)) return false
    await db.tragen.put({
      id: eintrag.id,
      outfitId: eintrag.outfitId,
      datum: eintrag.datum,
      ...nurGesetzt(eintrag),
    })
    return true
  })
}

export const loescheTragen = (id: string) => db.tragen.delete(id)

/** Ergänzt das Wetter, wenn es erst nach dem Speichern eintrifft. Überschreibt nichts. */
export async function ergaenzeWetter(tragenId: string, wetter: WetterAngaben) {
  await db.transaction('rw', db.tragen, async () => {
    const e = await db.tragen.get(tragenId)
    if (e && e.temperatur === undefined && e.wetterlage === undefined) {
      await db.tragen.update(tragenId, nurGesetzt(wetter))
    }
  })
}

const gleicherName = (a: string, b: string) => a.toLocaleLowerCase('de') === b.toLocaleLowerCase('de')

function pruefeName(alle: Kategorie[], name: string, ausser?: string): string {
  const sauber = name.trim()
  if (!sauber) throw new Error('Bitte einen Namen eingeben.')
  if (alle.some((k) => k.id !== ausser && gleicherName(k.name, sauber))) {
    throw new Error(`„${sauber}“ gibt es schon.`)
  }
  return sauber
}

export async function legeKategorieAn(name: string): Promise<string> {
  return db.transaction('rw', db.kategorien, async () => {
    const alle = await db.kategorien.toArray()
    const id = neueId()
    await db.kategorien.add({
      id,
      name: pruefeName(alle, name),
      reihenfolge: Math.max(-1, ...alle.map((k) => k.reihenfolge)) + 1,
    })
    return id
  })
}

export async function benenneKategorieUm(id: string, name: string) {
  await db.transaction('rw', db.kategorien, async () => {
    await db.kategorien.update(id, { name: pruefeName(await db.kategorien.toArray(), name, id) })
  })
}

/** Entfernt nur die Zuordnung, die Outfits bleiben erhalten. */
export async function loescheKategorie(id: string) {
  await db.transaction('rw', db.kategorien, db.outfits, async () => {
    await db.outfits
      .where('kategorieIds')
      .equals(id)
      .modify((o: Outfit) => {
        o.kategorieIds = o.kategorieIds.filter((k) => k !== id)
      })
    await db.kategorien.delete(id)
  })
}

export async function loescheAlles() {
  await db.transaction('rw', db.tables, async () => {
    for (const tabelle of db.tables) await tabelle.clear()
    await db.kategorien.bulkAdd(startkategorien())
  })
}

/**
 * Entfernt Bilder ohne Outfit. Solche Reste entstehen nur, wenn eine
 * Wiederherstellung mittendrin abbricht (siehe backup.ts).
 */
export async function raeumeBilderAuf() {
  if (!(await lies<boolean>('wiederherstellungOffen'))) return
  await db.transaction('rw', db.outfits, db.fotos, db.vorschau, db.einstellungen, async () => {
    const benutzt = new Set((await db.outfits.toArray()).map((o) => o.bildId))
    for (const tabelle of [db.fotos, db.vorschau]) {
      const schluessel = await tabelle.toCollection().primaryKeys()
      await tabelle.bulkDelete(schluessel.filter((k) => !benutzt.has(k)))
    }
    await db.einstellungen.delete('wiederherstellungOffen')
  })
}
