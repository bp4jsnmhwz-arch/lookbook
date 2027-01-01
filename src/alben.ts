import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './daten/db'
import type { Kategorie, Outfit } from './daten/typen'

export interface Album {
  id: string
  name: string
  outfits: Outfit[]
  /** Fehlt bei den festen Alben „Favoriten“, „Ohne Kategorie“ und „Alle Outfits“ */
  kategorie?: Kategorie
}

/** Alle Alben, neueste Outfits zuerst. undefined, solange die Datenbank lädt. */
export function useAlben(): Album[] | undefined {
  return useLiveQuery(async () => {
    const [kategorien, outfits] = await Promise.all([
      db.kategorien.orderBy('reihenfolge').toArray(),
      db.outfits.orderBy('erstelltAm').reverse().toArray(),
    ])
    const feste: Album[] = [
      { id: 'favoriten', name: 'Favoriten', outfits: outfits.filter((o) => o.favorit) },
      { id: 'ohne', name: 'Ohne Kategorie', outfits: outfits.filter((o) => !o.kategorieIds.length) },
      { id: 'alle', name: 'Alle Outfits', outfits },
    ]
    return [
      ...kategorien.map((k) => ({
        id: k.id,
        name: k.name,
        kategorie: k,
        outfits: outfits.filter((o) => o.kategorieIds.includes(k.id)),
      })),
      ...feste.filter((a) => a.outfits.length),
    ]
  })
}
