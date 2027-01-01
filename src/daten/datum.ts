import type { Tag } from './typen'

const zwei = (n: number) => String(n).padStart(2, '0')

/** Lokales Kalenderdatum, nie toISOString(): das wäre UTC und nachts der falsche Tag. */
export function alsTag(d: Date): Tag {
  return `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`
}

export const heute = (): Tag => alsTag(new Date())

/** Mittags statt Mitternacht, damit die Zeitumstellung nie den Tag verschiebt. */
export function alsDatum(tag: Tag): Date {
  const [j, m, t] = tag.split('-').map(Number)
  return new Date(j!, m! - 1, t!, 12)
}

export function istTag(wert: unknown): wert is Tag {
  return typeof wert === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(wert) && alsTag(alsDatum(wert)) === wert
}

export function tageZwischen(von: Tag, bis: Tag): number {
  return Math.round((alsDatum(bis).getTime() - alsDatum(von).getTime()) / 86_400_000)
}

const lang = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })
const kurz = new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })
const monat = new Intl.DateTimeFormat('de-DE', { month: 'long', year: 'numeric' })

export const tagZahl = (tag: Tag) => tag.split('-').reverse().join('.')
export const tagLang = (tag: Tag) => lang.format(alsDatum(tag))
export const tagKurz = (tag: Tag) => kurz.format(alsDatum(tag))
export const monatsname = (jahr: number, m: number) => monat.format(new Date(jahr, m, 1, 12))

export function vorWieLange(tag: Tag, bezug: Tag = heute()): string {
  const n = tageZwischen(tag, bezug)
  if (n <= 0) return 'heute'
  if (n === 1) return 'gestern'
  return `vor ${n} Tagen`
}

/** Zellen einer Monatsansicht, Woche beginnt am Montag. null = leeres Feld vor dem Ersten. */
export function monatszellen(jahr: number, m: number): (Tag | null)[] {
  const versatz = (new Date(jahr, m, 1, 12).getDay() + 6) % 7
  const tage = new Date(jahr, m + 1, 0, 12).getDate()
  return [
    ...Array<null>(versatz).fill(null),
    ...Array.from({ length: tage }, (_, i) => alsTag(new Date(jahr, m, i + 1, 12))),
  ]
}
