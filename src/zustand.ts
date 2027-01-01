import { useSyncExternalStore } from 'react'
import { verarbeiteFoto, type Bild } from './daten/bild'

function speicher<T>(start: T) {
  let wert = start
  const hoerer = new Set<() => void>()
  const abonniere = (h: () => void) => {
    hoerer.add(h)
    return () => hoerer.delete(h)
  }
  return {
    setze(neu: T) {
      wert = neu
      hoerer.forEach((h) => h())
    },
    nutze: () => useSyncExternalStore(abonniere, () => wert),
  }
}

// ── Aufgaben, die über jeder Ansicht liegen können ───────────────────────

export type Aufgabe =
  /** vorschlag: Kategorie des Albums, aus dem heraus hinzugefügt wird */
  | { art: 'speichern'; url: string; bild: Promise<Bild>; kamera: boolean; vorschlag?: string }
  | { art: 'import'; dateien: File[]; vorschlag?: string }
  | { art: 'bearbeiten'; outfitId: string }
  /** fertig: nach „Fertig“, beendet die Auswahl im Album */
  | { art: 'zuordnen'; outfitIds: string[]; fertig?: () => void }
  | { art: 'backup' }

export const aufgabe = speicher<Aufgabe | null>(null)

/** Ein Foto: ein Tipp auf die Kategorie genügt. Mehrere: gesammelt zuordnen. */
export function fuegeHinzu(dateien: File[], kamera: boolean, vorschlag?: string) {
  const [datei] = dateien
  if (!datei) return
  if (dateien.length > 1) return aufgabe.setze({ art: 'import', dateien, vorschlag })
  const bild = verarbeiteFoto(datei)
  bild.catch(() => {}) // Fehler zeigt die Speichern-Ansicht
  aufgabe.setze({ art: 'speichern', url: URL.createObjectURL(datei), bild, kamera, vorschlag })
}

// ── Kurze Meldungen ──────────────────────────────────────────────────────

export interface Meldung {
  text: string
  aktion?: { name: string; tue: () => void }
}

export const meldung = speicher<Meldung | null>(null)
let uhr: ReturnType<typeof setTimeout> | undefined

export function melde(text: string, aktion?: Meldung['aktion']) {
  clearTimeout(uhr)
  meldung.setze({ text, aktion })
  uhr = setTimeout(() => meldung.setze(null), aktion ? 6000 : 3000)
}

export const fehlertext = (e: unknown): string => {
  const name = (e as { name?: string })?.name
  const innen = (e as { inner?: { name?: string } })?.inner?.name
  if (name === 'QuotaExceededError' || innen === 'QuotaExceededError') {
    return 'Der Speicher ist voll. Gib auf dem iPhone Platz frei und versuche es noch einmal.'
  }
  return e instanceof Error && e.message ? e.message : 'Das hat nicht geklappt. Bitte noch einmal versuchen.'
}
