import { useState } from 'react'
import { Blatt } from '../teile/Blatt'
import { FilterLeiste, Raster, filtere, useOutfits } from '../teile/Galerie'
import { Leer } from '../teile/Kleinteile'
import type { Filter } from '../zustand'

/** Vorhandenes Outfit auswählen, ein Tipp genügt. */
export function Auswahl({ titel, waehle, schliesse }: { titel: string; waehle: (id: string) => void; schliesse: () => void }) {
  const outfits = useOutfits()
  const [filter, setFilter] = useState<Filter>({ favorit: false })
  const sichtbar = outfits && filtere(outfits, filter)
  return (
    <Blatt voll titel={titel} schliesse={schliesse}>
      {outfits && outfits.length > 0 && <FilterLeiste filter={filter} setze={setFilter} outfits={outfits} />}
      {sichtbar && sichtbar.length > 0 && <Raster outfits={sichtbar} tippe={waehle} />}
      {sichtbar?.length === 0 && (
        <Leer
          titel={outfits!.length ? 'Nichts gefunden' : 'Noch keine Outfits'}
          text={outfits!.length ? 'Kein Outfit passt zu diesem Filter.' : 'Nimm zuerst ein Foto auf oder importiere welche.'}
        />
      )}
    </Blatt>
  )
}
