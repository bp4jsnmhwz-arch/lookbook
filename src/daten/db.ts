import Dexie, { type EntityTable } from 'dexie'
import type { Bilddatei, Einstellung, Kategorie, Outfit, Tragen } from './typen'

export const STARTKATEGORIEN = ['Sport', 'Cozy', 'Elegant', 'Arbeiten', 'Casual']

export const neueId = () => crypto.randomUUID()

/**
 * REGELN FÜR UPDATES (damit nie Daten verloren gehen)
 * 1. Den Namen „lookbook“ und bestehende version(n)-Blöcke nie ändern oder löschen.
 * 2. Neue Tabellen oder Indizes nur über einen zusätzlichen Block ergänzen, z. B.
 *    this.version(2).stores({ reisen: 'id, von' })   // Version 3 der App
 *    Nicht genannte Tabellen bleiben dabei unverändert erhalten.
 * 3. Neue Felder immer optional machen; alte Datensätze kennen sie nicht.
 * 4. Eine Tabelle nie auf null setzen.
 */
export class LookbookDB extends Dexie {
  outfits!: EntityTable<Outfit, 'id'>
  tragen!: EntityTable<Tragen, 'id'>
  kategorien!: EntityTable<Kategorie, 'id'>
  fotos!: EntityTable<Bilddatei, 'bildId'>
  vorschau!: EntityTable<Bilddatei, 'bildId'>
  einstellungen!: EntityTable<Einstellung, 'schluessel'>

  constructor(name = 'lookbook') {
    super(name)
    this.version(1).stores({
      outfits: 'id, erstelltAm, *kategorieIds',
      tragen: 'id, outfitId, datum, [outfitId+datum]',
      kategorien: 'id, reihenfolge',
      fotos: 'bildId',
      vorschau: 'bildId',
      einstellungen: 'schluessel',
    })
    this.on('populate', (tx) => tx.table('kategorien').bulkAdd(startkategorien()))
  }
}

export const startkategorien = (): Kategorie[] =>
  STARTKATEGORIEN.map((name, reihenfolge) => ({ id: neueId(), name, reihenfolge }))

export const db = new LookbookDB()

export async function lies<T>(schluessel: string): Promise<T | undefined> {
  return (await db.einstellungen.get(schluessel))?.wert as T | undefined
}

export const schreibe = (schluessel: string, wert: unknown) => db.einstellungen.put({ schluessel, wert })
