export type Waerme = 'kalt' | 'mild' | 'warm'
export type Wetterlage = 'sonnig' | 'bewoelkt' | 'nebel' | 'regen' | 'schnee' | 'gewitter'

/** Lokales Datum als JJJJ-MM-TT, bewusst ohne Uhrzeit und Zeitzone. */
export type Tag = string

export interface Outfit {
  id: string
  /** Verweist auf Foto und Vorschaubild. Ein neues Foto bekommt immer eine neue bildId. */
  bildId: string
  kategorieIds: string[]
  favorit: boolean
  notiz: string
  /** Nur noch für alte Daten und Backups, die App zeigt und setzt es nicht mehr */
  waerme?: Waerme
  /** Zeitstempel in Millisekunden */
  erstelltAm: number
}

/**
 * Trage-Einträge aus Version 1.0. Die App zeigt sie nicht mehr an, bewahrt sie
 * aber in Datenbank und Backup auf, damit nichts verloren geht.
 */
export interface Tragen {
  id: string
  outfitId: string
  datum: Tag
  temperatur?: number
  wetterlage?: Wetterlage
}

export interface Kategorie {
  id: string
  name: string
  reihenfolge: number
}

/** Bilddaten als ArrayBuffer: in IndexedDB unter iOS robuster als Blobs. */
export interface Bilddatei {
  bildId: string
  daten: ArrayBuffer
}

export interface Einstellung {
  schluessel: string
  wert: unknown
}

export const WAERMEN: { wert: Waerme; name: string }[] = [
  { wert: 'kalt', name: 'Kalt' },
  { wert: 'mild', name: 'Mild' },
  { wert: 'warm', name: 'Warm' },
]

export const WETTERLAGEN: Record<Wetterlage, string> = {
  sonnig: 'Sonnig',
  bewoelkt: 'Bewölkt',
  nebel: 'Nebel',
  regen: 'Regen',
  schnee: 'Schnee',
  gewitter: 'Gewitter',
}
