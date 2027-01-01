import { ChevronLeft, Heart, Pencil } from 'lucide-react'
import { memo, useState } from 'react'
import { useAlben } from '../alben'
import { WAERMEN, type Outfit, type Waerme } from '../daten/typen'
import { useOrt, zeigeOutfit, zurueck } from '../router'
import { Bild } from '../teile/Bild'
import { Chip } from '../teile/Felder'
import { KategorieBlatt } from '../teile/KategorieBlatt'
import { Leer } from '../teile/Kleinteile'
import { Leiste } from '../teile/Leiste'
import { useLangDruck } from '../teile/langdruck'
import { aufgabe } from '../zustand'
import { Betrachter, Gemischt } from './Betrachter'

const Kachel = memo(function Kachel({ outfit, album }: { outfit: Outfit; album: string }) {
  const lang = useLangDruck(() => aufgabe.setze({ art: 'zuordnen', outfitId: outfit.id }))
  return (
    <button
      {...lang}
      className="kachel"
      onClick={() => zeigeOutfit(album, outfit.id)}
      aria-label={['Outfit', outfit.notiz, outfit.favorit && 'Favorit'].filter(Boolean).join(', ')}
    >
      <Bild bildId={outfit.bildId} />
      {outfit.favorit && <Heart className="marke" fill="currentColor" size={18} aria-hidden />}
    </button>
  )
})

/** Zeigt sofort alle Outfits des Albums. Filter erscheinen nur, wenn sie etwas bewirken. */
export function Album({ id }: { id: string }) {
  const { outfit, mischen } = useOrt()
  const album = useAlben()?.find((a) => a.id === id)
  const [waerme, setWaerme] = useState<Waerme>()
  const [favorit, setFavorit] = useState(false)
  const [aendern, setAendern] = useState(false)

  const alle = album?.outfits ?? []
  const waermen = WAERMEN.filter((w) => alle.some((o) => o.waerme === w.wert))
  const mitFavoriten = id !== 'favoriten' && alle.some((o) => o.favorit)
  const sichtbar = alle.filter((o) => (!waerme || o.waerme === waerme) && (!favorit || o.favorit))

  return (
    <>
      <div className="ebene" inert={!!outfit || !!mischen}>
        <main data-scroll>
          <header className="kopfzeile">
            <button className="rund" onClick={zurueck} aria-label="Zurück">
              <ChevronLeft />
            </button>
            <h1>{album?.name ?? ''}</h1>
            <span className="leise">{sichtbar.length || ''}</span>
            {album?.kategorie && (
              <button className="rund" onClick={() => setAendern(true)} aria-label="Kategorie ändern">
                <Pencil />
              </button>
            )}
          </header>
          {(waermen.length > 0 || mitFavoriten) && (
            <div className="schiene" role="group" aria-label="Filter">
              {mitFavoriten && (
                <Chip an={favorit} onClick={() => setFavorit(!favorit)}>
                  <Heart aria-hidden size={16} /> Favoriten
                </Chip>
              )}
              {waermen.map((w) => (
                <Chip key={w.wert} an={waerme === w.wert} onClick={() => setWaerme(waerme === w.wert ? undefined : w.wert)}>
                  {w.name}
                </Chip>
              ))}
            </div>
          )}
          {sichtbar.length > 0 && (
            <div className="raster">
              {sichtbar.map((o) => (
                <Kachel key={o.id} outfit={o} album={id} />
              ))}
            </div>
          )}
          {album && !sichtbar.length && (
            <Leer
              titel={alle.length ? 'Nichts gefunden' : 'Noch keine Outfits'}
              text={alle.length ? 'Kein Outfit passt zu diesem Filter.' : 'Fotografiere dein erstes Outfit oder wähle unten links Fotos aus.'}
            >
              {alle.length > 0 && (
                <button
                  className="knopf"
                  onClick={() => {
                    setWaerme(undefined)
                    setFavorit(false)
                  }}
                >
                  Filter zurücksetzen
                </button>
              )}
            </Leer>
          )}
        </main>
        <Leiste album={id} kategorieId={album?.kategorie?.id} mischbar={alle.length > 1} />
        {aendern && album?.kategorie && (
          <KategorieBlatt kategorie={album.kategorie} schliesse={() => setAendern(false)} geloescht={zurueck} />
        )}
      </div>
      {album && outfit && (
        <Betrachter ids={sichtbar.some((o) => o.id === outfit) ? sichtbar.map((o) => o.id) : [outfit]} start={outfit} />
      )}
      {album && mischen && <Gemischt ids={alle.map((o) => o.id)} />}
    </>
  )
}
