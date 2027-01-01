import { useSyncExternalStore } from 'react'
import { ergaenzeWetter, trageEin, loescheTragen, type WetterAngaben } from './daten/aktionen'
import { verarbeiteFoto, type Bild } from './daten/bild'
import { heute } from './daten/datum'
import type { Tag } from './daten/typen'
import { frischesWetter, laufenderAbruf } from './daten/wetter'

function speicher<T>(start: T) {
  let wert = start
  const hoerer = new Set<() => void>()
  const abonniere = (h: () => void) => {
    hoerer.add(h)
    return () => hoerer.delete(h)
  }
  return {
    lies: () => wert,
    setze(neu: T) {
      wert = neu
      hoerer.forEach((h) => h())
    },
    nutze: () => useSyncExternalStore(abonniere, () => wert),
  }
}

// ── Vollbild-Aufgaben, die über jeder Ansicht liegen können ──────────────

export type Aufgabe =
  | { art: 'speichern'; url: string; bild: Promise<Bild>; datum: Tag }
  | { art: 'import'; dateien: File[] }
  | { art: 'auswahl'; datum: Tag }
  | { art: 'tag'; datum: Tag }
  | { art: 'backup' }

export const aufgabe = speicher<Aufgabe | null>(null)

export function starteSpeichern(datei: File, datum: Tag) {
  const bild = verarbeiteFoto(datei)
  bild.catch(() => {}) // Fehler zeigt die Speichern-Ansicht
  aufgabe.setze({ art: 'speichern', url: URL.createObjectURL(datei), bild, datum })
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
  const name = (e as { name?: string; inner?: { name?: string } })?.name
  const innen = (e as { inner?: { name?: string } })?.inner?.name
  if (name === 'QuotaExceededError' || innen === 'QuotaExceededError') {
    return 'Der Speicher ist voll. Gib auf dem iPhone Platz frei und versuche es noch einmal.'
  }
  return e instanceof Error && e.message ? e.message : 'Das hat nicht geklappt. Bitte noch einmal versuchen.'
}

// ── Heutiger Tag, auch wenn die App über Nacht offen bleibt ──────────────

const tag = speicher<Tag>(heute())
export const useHeute = tag.nutze
export function pruefeTag() {
  if (tag.lies() !== heute()) tag.setze(heute())
}

// ── Tragen ───────────────────────────────────────────────────────────────

/** Wetter gehört nur an Einträge von heute. */
export function wetterFuer(datum: Tag): WetterAngaben {
  const w = datum === heute() ? frischesWetter() : undefined
  return w ? { temperatur: w.temperatur, wetterlage: w.wetterlage } : {}
}

/** Läuft der Wetterabruf beim Speichern noch, kommt die Temperatur danach dazu. */
export function wetterNachtragen(tragenId: string, datum: Tag) {
  if (datum !== heute() || frischesWetter()) return
  void laufenderAbruf()?.then((w) => w && ergaenzeWetter(tragenId, w))
}

/** Trägt ein vorhandenes Outfit ein, meldet das Ergebnis und bietet „Rückgängig“ an. */
export async function ziehAn(outfitId: string, datum: Tag): Promise<boolean> {
  try {
    const { id, neu } = await trageEin(outfitId, datum, wetterFuer(datum))
    const wann = datum === heute() ? 'heute' : 'diesen Tag'
    if (!neu) {
      melde(`Dieses Outfit ist für ${wann} schon eingetragen.`)
      return true
    }
    wetterNachtragen(id, datum)
    melde(`Für ${wann} eingetragen.`, { name: 'Rückgängig', tue: () => void loescheTragen(id) })
    return true
  } catch (e) {
    melde(fehlertext(e))
    return false
  }
}

/** Filter der Galerie bleiben beim Tab-Wechsel erhalten. */
export interface Filter {
  kategorie?: string
  waerme?: 'kalt' | 'mild' | 'warm'
  favorit: boolean
}
export const OHNE_KATEGORIE = 'ohne'
export const galerieFilter = speicher<Filter>({ favorit: false })
