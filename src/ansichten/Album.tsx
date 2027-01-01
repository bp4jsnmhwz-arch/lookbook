import { Check, ChevronLeft, CircleCheck, Heart, Pencil, X } from 'lucide-react'
import { memo, useCallback, useEffect, useState } from 'react'
import { useAlben } from '../alben'
import type { Outfit } from '../daten/typen'
import { useOrt, zeigeOutfit, zurueck } from '../router'
import { Bild } from '../teile/Bild'
import { Chip } from '../teile/Felder'
import { KategorieBlatt } from '../teile/KategorieBlatt'
import { Leer } from '../teile/Kleinteile'
import { Leiste } from '../teile/Leiste'
import { useLangDruck } from '../teile/langdruck'
import { aufgabe } from '../zustand'
import { Betrachter } from './Betrachter'

interface KachelProps {
  outfit: Outfit
  album: string
  /** Nur beim Auswählen gesetzt: ob das Outfit gewählt ist */
  gewaehlt?: boolean
  waehle: (id: string) => void
}

const Kachel = memo(function Kachel({ outfit, album, gewaehlt, waehle }: KachelProps) {
  const waehlt = gewaehlt !== undefined
  const lang = useLangDruck(() =>
    waehlt ? waehle(outfit.id) : aufgabe.setze({ art: 'zuordnen', outfitIds: [outfit.id] }),
  )
  return (
    <button
      {...lang}
      className="kachel"
      onClick={() => (waehlt ? waehle(outfit.id) : zeigeOutfit(album, outfit.id))}
      aria-pressed={gewaehlt}
      aria-label={['Outfit', outfit.notiz, outfit.favorit && 'Favorit'].filter(Boolean).join(', ')}
    >
      <Bild bildId={outfit.bildId} />
      {outfit.favorit && <Heart className="marke" fill="currentColor" size={18} aria-hidden />}
      {gewaehlt && (
        <span className="haken">
          <Check size={18} strokeWidth={3} aria-hidden />
        </span>
      )}
      {gewaehlt === false && <span className="kreis" />}
    </button>
  )
})

/** Zeigt sofort alle Outfits des Albums, auf Wunsch zum Auswählen. */
export function Album({ id }: { id: string }) {
  const { outfit } = useOrt()
  const alben = useAlben()
  const album = alben?.find((a) => a.id === id)
  const [favorit, setFavorit] = useState(false)
  const [aendern, setAendern] = useState(false)
  /** undefined: keine Auswahl im Gang */
  const [wahl, setWahl] = useState<ReadonlySet<string>>()

  // Kategorie gelöscht oder „Ohne Kategorie“ leer geworden: Das Album gibt es nicht mehr.
  const verschwunden = !!alben && !album
  useEffect(() => {
    if (verschwunden) zurueck()
  }, [verschwunden, outfit])

  const waehle = useCallback((outfitId: string) => {
    setWahl((alt) => {
      const neu = new Set(alt)
      if (!neu.delete(outfitId)) neu.add(outfitId)
      return neu
    })
  }, [])

  const alle = album?.outfits ?? []
  const mitFavoriten = id !== 'favoriten' && alle.some((o) => o.favorit)
  const sichtbar = alle.filter((o) => !favorit || !mitFavoriten || o.favorit)
  const gewaehlte = wahl ? sichtbar.filter((o) => wahl.has(o.id)).map((o) => o.id) : []
  const alleGewaehlt = gewaehlte.length === sichtbar.length

  return (
    <>
      <div className="ebene" inert={!!outfit}>
        <main data-scroll>
          {wahl ? (
            <header className="kopfzeile fest">
              <button className="rund" onClick={() => setWahl(undefined)} aria-label="Auswahl beenden">
                <X />
              </button>
              <h1>{gewaehlte.length ? `${gewaehlte.length} ausgewählt` : 'Auswählen'}</h1>
            </header>
          ) : (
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
          )}
          {alle.length > 0 && (
            <div className="schiene">
              {wahl ? (
                <Chip an={alleGewaehlt} onClick={() => setWahl(new Set(alleGewaehlt ? [] : sichtbar.map((o) => o.id)))}>
                  Alle auswählen
                </Chip>
              ) : (
                <button className="chip" onClick={() => setWahl(new Set())}>
                  <CircleCheck aria-hidden size={18} /> Auswählen
                </button>
              )}
              {mitFavoriten && (
                <Chip an={favorit} onClick={() => setFavorit(!favorit)}>
                  <Heart aria-hidden size={16} /> Favoriten
                </Chip>
              )}
            </div>
          )}
          {sichtbar.length > 0 && (
            <div className="raster">
              {sichtbar.map((o) => (
                <Kachel key={o.id} outfit={o} album={id} gewaehlt={wahl?.has(o.id)} waehle={waehle} />
              ))}
            </div>
          )}
          {album && !alle.length && (
            <Leer titel="Noch keine Outfits" text="Fotografiere dein erstes Outfit oder wähle unten links Fotos aus." />
          )}
        </main>
        {wahl ? (
          <footer className="leiste">
            <button
              className="knopf haupt"
              disabled={!gewaehlte.length}
              onClick={() => aufgabe.setze({ art: 'zuordnen', outfitIds: gewaehlte, fertig: () => setWahl(undefined) })}
            >
              In Kategorie legen
            </button>
          </footer>
        ) : (
          <Leiste kategorieId={album?.kategorie?.id} />
        )}
        {aendern && album?.kategorie && (
          <KategorieBlatt kategorie={album.kategorie} schliesse={() => setAendern(false)} />
        )}
      </div>
      {album && outfit && (
        <Betrachter ids={sichtbar.some((o) => o.id === outfit) ? sichtbar.map((o) => o.id) : [outfit]} start={outfit} />
      )}
    </>
  )
}
