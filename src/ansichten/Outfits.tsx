import { Plus } from 'lucide-react'
import { oeffne } from '../router'
import { FilterLeiste, Raster, filtere, istGefiltert, useOutfits } from '../teile/Galerie'
import { ImportKnopf, Leer } from '../teile/Kleinteile'
import { galerieFilter } from '../zustand'

const zeige = (id: string) => oeffne({ art: 'outfit', id })

export function Outfits() {
  const outfits = useOutfits()
  const filter = galerieFilter.nutze()
  if (!outfits) return <div className="seite" />
  const sichtbar = filtere(outfits, filter)
  return (
    <div className="seite">
      <header className="kopfzeile">
        <h1>Outfits</h1>
        {outfits.length > 0 && (
          <span className="leise">{istGefiltert(filter) ? `${sichtbar.length} von ${outfits.length}` : outfits.length}</span>
        )}
        <ImportKnopf className="rund">
          <Plus aria-label="Fotos importieren" />
        </ImportKnopf>
      </header>
      {outfits.length === 0 ? (
        <Leer
          titel="Dein Lookbook ist noch leer"
          text="Importiere 15 bis 20 Lieblingsoutfits aus deinen Fotos. Dann hast du sofort etwas zum Stöbern."
        >
          <ImportKnopf className="knopf haupt">Fotos auswählen</ImportKnopf>
        </Leer>
      ) : (
        <>
          <FilterLeiste filter={filter} setze={galerieFilter.setze} outfits={outfits} />
          {sichtbar.length ? (
            <Raster outfits={sichtbar} tippe={zeige} />
          ) : (
            <Leer titel="Nichts gefunden" text="Kein Outfit passt zu diesem Filter.">
              <button className="knopf" onClick={() => galerieFilter.setze({ favorit: false })}>
                Filter zurücksetzen
              </button>
            </Leer>
          )}
        </>
      )}
    </div>
  )
}
