import { raeumeBilderAuf } from './aktionen'
import { alsTag, istTag } from './datum'
import { db, neueId, schreibe } from './db'
import { WAERMEN, WETTERLAGEN, type Kategorie, type Outfit, type Tragen } from './typen'
import { ZipLeser, ZipSchreiber } from './zip'

const FORMAT = 'lookbook-backup'
/** Erhöhen, sobald neue Tabellen dazukommen. Ältere Backups müssen lesbar bleiben. */
const VERSION = 1
const INHALT = 'backup.json'

interface BackupInhalt {
  format: string
  version: number
  erstelltAm: number
  kategorien: Kategorie[]
  outfits: Outfit[]
  tragen: Tragen[]
}

export type Fortschritt = (erledigt: number, gesamt: number) => void

const foto = (bildId: string) => `fotos/${bildId}.jpg`
const vorschau = (bildId: string) => `vorschau/${bildId}.jpg`

export async function erstelleBackup(fortschritt?: Fortschritt): Promise<File> {
  const jetzt = new Date()
  const [kategorien, outfits, tragen] = await db.transaction('r', db.kategorien, db.outfits, db.tragen, () =>
    Promise.all([db.kategorien.toArray(), db.outfits.toArray(), db.tragen.toArray()]),
  )
  const inhalt: BackupInhalt = {
    format: FORMAT,
    version: VERSION,
    erstelltAm: jetzt.getTime(),
    kategorien,
    outfits,
    tragen,
  }
  const zip = new ZipSchreiber(jetzt)
  zip.fuegeHinzu(INHALT, new TextEncoder().encode(JSON.stringify(inhalt, null, 1)))
  for (const [i, o] of outfits.entries()) {
    const [gross, klein] = await Promise.all([db.fotos.get(o.bildId), db.vorschau.get(o.bildId)])
    if (!gross || !klein) throw new Error('Ein Foto fehlt in der Datenbank. Das Backup wurde abgebrochen.')
    zip.fuegeHinzu(foto(o.bildId), new Uint8Array(gross.daten))
    zip.fuegeHinzu(vorschau(o.bildId), new Uint8Array(klein.daten))
    fortschritt?.(i + 1, outfits.length)
  }
  return new File(zip.fertig(), `Lookbook-Backup-${alsTag(jetzt)}.zip`, { type: 'application/zip' })
}

const istObjekt = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null
const istText = (x: unknown): x is string => typeof x === 'string'
const istZahl = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
const eindeutig = (liste: { id: string }[]) => new Set(liste.map((x) => x.id)).size === liste.length

function pruefe(roh: unknown): BackupInhalt {
  const falsch = new Error('Diese Datei ist kein Lookbook-Backup.')
  if (!istObjekt(roh) || roh.format !== FORMAT || !istZahl(roh.version) || !istZahl(roh.erstelltAm)) throw falsch
  if (roh.version > VERSION) {
    throw new Error('Dieses Backup stammt aus einer neueren App-Version. Bitte zuerst die App aktualisieren.')
  }
  if (!Array.isArray(roh.kategorien) || !Array.isArray(roh.outfits) || !Array.isArray(roh.tragen)) throw falsch
  const kategorien = roh.kategorien as Kategorie[]
  const outfits = roh.outfits as Outfit[]
  const tragen = roh.tragen as Tragen[]
  const outfitIds = new Set(outfits.map((o) => o?.id))
  const stimmig =
    kategorien.every((k) => istObjekt(k) && istText(k.id) && istText(k.name) && istZahl(k.reihenfolge)) &&
    outfits.every(
      (o) =>
        istObjekt(o) &&
        istText(o.id) &&
        istText(o.bildId) &&
        Array.isArray(o.kategorieIds) &&
        o.kategorieIds.every(istText) &&
        typeof o.favorit === 'boolean' &&
        istText(o.notiz) &&
        istZahl(o.erstelltAm) &&
        (o.waerme === undefined || WAERMEN.some((w) => w.wert === o.waerme)),
    ) &&
    tragen.every(
      (t) =>
        istObjekt(t) &&
        istText(t.id) &&
        outfitIds.has(t.outfitId) &&
        istTag(t.datum) &&
        (t.temperatur === undefined || istZahl(t.temperatur)) &&
        (t.wetterlage === undefined || t.wetterlage in WETTERLAGEN),
    ) &&
    [kategorien, outfits, tragen].every(eindeutig)
  if (!stimmig) throw new Error('Das Backup ist beschädigt und kann nicht gelesen werden.')
  return { format: FORMAT, version: roh.version, erstelltAm: roh.erstelltAm, kategorien, outfits, tragen }
}

export interface GeoeffnetesBackup {
  zip: ZipLeser
  inhalt: BackupInhalt
}

/** Liest und prüft nur, ändert noch nichts. */
export async function oeffneBackup(datei: Blob): Promise<GeoeffnetesBackup> {
  const zip = await ZipLeser.oeffne(datei)
  // Nach erneutem Packen am Mac kann alles in einem Unterordner liegen; der wird nicht unterstützt.
  if (!zip.namen().includes(INHALT)) throw new Error('Diese Datei ist kein Lookbook-Backup.')
  let roh: unknown
  try {
    roh = JSON.parse(new TextDecoder().decode(await zip.lies(INHALT)))
  } catch {
    throw new Error('Das Backup ist beschädigt und kann nicht gelesen werden.')
  }
  const inhalt = pruefe(roh)
  const namen = new Set(zip.namen())
  const fehlend = inhalt.outfits.filter((o) => !namen.has(foto(o.bildId)) || !namen.has(vorschau(o.bildId)))
  if (fehlend.length) throw new Error(`Im Backup fehlen Fotos von ${fehlend.length} Outfits.`)
  return { zip, inhalt }
}

/**
 * Alles oder nichts: Erst werden alle Fotos geprüft und unter neuen bildIds
 * danebengelegt, dann tauscht eine einzige Transaktion die Daten aus.
 * Schlägt vorher etwas fehl, bleibt der bisherige Stand unverändert.
 */
export async function stelleWiederHer({ zip, inhalt }: GeoeffnetesBackup, fortschritt?: Fortschritt) {
  await schreibe('wiederherstellungOffen', true)
  try {
    const neueBildIds = new Map<string, string>()
    for (const [i, o] of inhalt.outfits.entries()) {
      const gross = await zip.lies(foto(o.bildId))
      const klein = await zip.lies(vorschau(o.bildId))
      const bildId = neueId()
      await db.transaction('rw', db.fotos, db.vorschau, async () => {
        await db.fotos.add({ bildId, daten: gross.buffer })
        await db.vorschau.add({ bildId, daten: klein.buffer })
      })
      neueBildIds.set(o.id, bildId)
      fortschritt?.(i + 1, inhalt.outfits.length)
    }
    await db.transaction('rw', db.outfits, db.tragen, db.kategorien, db.einstellungen, async () => {
      await Promise.all([db.outfits.clear(), db.tragen.clear(), db.kategorien.clear()])
      await db.kategorien.bulkAdd(inhalt.kategorien)
      await db.outfits.bulkAdd(inhalt.outfits.map((o) => ({ ...o, bildId: neueBildIds.get(o.id)! })))
      await db.tragen.bulkAdd(inhalt.tragen)
      await db.einstellungen.put({ schluessel: 'letztesBackup', wert: inhalt.erstelltAm })
    })
  } finally {
    await raeumeBilderAuf()
  }
}

const TAG = 86_400_000
export const BACKUP_TAGE = 30

/** Ohne bisheriges Backup meldet sich der Hinweis ab 10 Outfits oder nach 30 Tagen. */
export function backupFaellig(
  letztes: number | undefined,
  anzahl: number,
  aeltestes: number | undefined,
  jetzt = Date.now(),
): boolean {
  if (!anzahl) return false
  if (letztes !== undefined) return jetzt - letztes > BACKUP_TAGE * TAG
  return anzahl >= 10 || (aeltestes !== undefined && jetzt - aeltestes > BACKUP_TAGE * TAG)
}
