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

const kurz = new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })

export const tagKurz = (tag: Tag) => kurz.format(alsDatum(tag))

export function vorWieLange(tag: Tag, bezug: Tag = heute()): string {
  const n = tageZwischen(tag, bezug)
  if (n <= 0) return 'heute'
  if (n === 1) return 'gestern'
  return `vor ${n} Tagen`
}
