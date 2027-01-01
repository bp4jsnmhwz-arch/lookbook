import { db, lies, neueId, startkategorien } from './db'
import type { Bild } from './bild'
import type { Kategorie, Outfit } from './typen'

export interface OutfitAngaben {
  kategorieIds: string[]
  favorit: boolean
  notiz: string
}

export interface NeuesOutfit {
  bild: Bild
  angaben: OutfitAngaben
}

/** Legt Outfits samt Fotos an, entweder alle oder keines. */
export async function legeOutfitsAn(neue: NeuesOutfit[]): Promise<string[]> {
  const jetzt = Date.now()
  const saetze = await Promise.all(
    neue.map(async (n) => ({
      ...n,
      foto: await n.bild.foto.arrayBuffer(),
      vorschau: await n.bild.vorschau.arrayBuffer(),
    })),
  )
  return db.transaction('rw', db.outfits, db.fotos, db.vorschau, async () => {
    const ids: string[] = []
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
      ids.push(outfitId)
    }
    return ids
  })
}

export const aendereOutfit = (id: string, angaben: Partial<OutfitAngaben>) => db.outfits.update(id, angaben)

/** Legt Outfits in eine Kategorie (drin) oder nimmt sie heraus. Andere Kategorien bleiben. */
export const setzeKategorie = (outfitIds: string[], kategorieId: string, drin: boolean) =>
  db.outfits
    .where('id')
    .anyOf(outfitIds)
    .modify((o) => {
      const andere = o.kategorieIds.filter((k) => k !== kategorieId)
      o.kategorieIds = drin ? [...andere, kategorieId] : andere
    })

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

/** Speichert die Reihenfolge der Alben. Nicht genannte Kategorien rücken ans Ende. */
export async function ordneKategorien(ids: string[]) {
  await db.transaction('rw', db.kategorien, async () => {
    const alle = await db.kategorien.orderBy('reihenfolge').toArray()
    const platz = (k: Kategorie) => (ids.includes(k.id) ? ids.indexOf(k.id) : ids.length)
    alle.sort((a, b) => platz(a) - platz(b))
    await db.kategorien.bulkPut(alle.map((k, reihenfolge) => ({ ...k, reihenfolge })))
  })
}

/** Tauscht den Platz mit dem Nachbarn. richtung: -1 nach vorn, 1 nach hinten */
export async function verschiebeKategorie(id: string, richtung: -1 | 1) {
  await db.transaction('rw', db.kategorien, async () => {
    const alle = await db.kategorien.orderBy('reihenfolge').toArray()
    const von = alle.findIndex((k) => k.id === id)
    const nach = von + richtung
    if (von < 0 || !alle[nach]) return
    ;[alle[von], alle[nach]] = [alle[nach]!, alle[von]!]
    await db.kategorien.bulkPut(alle.map((k, reihenfolge) => ({ ...k, reihenfolge })))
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
