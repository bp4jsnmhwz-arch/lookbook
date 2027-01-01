import { useLiveQuery } from 'dexie-react-hooks'
import { Ellipsis, Plus, Shirt } from 'lucide-react'
import { useState } from 'react'
import { useAlben, type Album } from '../alben'
import { backupFaellig } from '../daten/backup'
import { ordneKategorien } from '../daten/aktionen'
import { lies } from '../daten/db'
import { istInstalliert, istIos } from '../geraet'
import { zeigeAlbum, zeigeMehr } from '../router'
import { useAnordnen } from '../teile/anordnen'
import { Bild } from '../teile/Bild'
import { KategorieBlatt } from '../teile/KategorieBlatt'
import { Leiste } from '../teile/Leiste'
import { aufgabe } from '../zustand'

function Hinweis({ alle }: { alle: Album['outfits'] }) {
  const letztes = useLiveQuery(async () => ({ wert: await lies<number>('letztesBackup') }))
  if (istIos() && !istInstalliert()) {
    return (
      <p className="hinweis">
        Du bist in Safari. Installiere Lookbook zuerst: Teilen, dann „Zum Home-Bildschirm“. Was du hier speicherst,
        erscheint nicht in der installierten App.
      </p>
    )
  }
  if (!letztes || !backupFaellig(letztes.wert, alle.length, alle.at(-1)?.erstelltAm)) return null
  return (
    <button className="hinweis" onClick={() => aufgabe.setze({ art: 'backup' })}>
      {letztes.wert === undefined ? 'Noch kein Backup.' : 'Letztes Backup älter als 30 Tage.'} <u>Jetzt sichern</u>
    </button>
  )
}

function AlbumKarte({ album, platz, gezogen }: { album: Album; platz: number; gezogen?: boolean }) {
  const drei = album.outfits.slice(0, 3)
  return (
    <button
      className={gezogen ? 'album gezogen' : 'album'}
      data-id={album.kategorie?.id}
      style={{ order: platz }}
      onClick={() => zeigeAlbum(album.id)}
      aria-label={`${album.name}, ${album.outfits.length} Outfits`}
    >
      <div className="collage" data-anzahl={drei.length}>
        {drei.map((o) => (
          <Bild key={o.id} bildId={o.bildId} />
        ))}
        {!drei.length && <Shirt size={38} strokeWidth={1.4} aria-hidden />}
      </div>
      <div className="albumname">
        <span>{album.name}</span>
        <span className="leise">{album.outfits.length}</span>
      </div>
    </button>
  )
}

function Raster({ alben }: { alben: Album[] }) {
  const [neu, setNeu] = useState(false)
  const ids = alben.flatMap((a) => a.kategorie?.id ?? [])
  const { raster, folge, gezogen } = useAnordnen(ids, ordneKategorien)
  return (
    <>
      <div className="alben" ref={raster}>
        {alben.map((a, i) => (
          <AlbumKarte key={a.id} album={a} platz={a.kategorie ? folge.indexOf(a.id) : i} gezogen={gezogen === a.id} />
        ))}
        <button className="album neu" style={{ order: alben.length }} onClick={() => setNeu(true)}>
          <Plus size={30} aria-hidden />
          Neue Kategorie
        </button>
      </div>
      {ids.length > 1 && <p className="tipp">Zum Anordnen ein Album gedrückt halten und ziehen.</p>}
      {neu && <KategorieBlatt schliesse={() => setNeu(false)} />}
    </>
  )
}

export function Start() {
  const alben = useAlben()
  if (!alben) return null
  const alle = alben.find((a) => a.id === 'alle')?.outfits ?? []
  return (
    <>
      <main data-scroll>
        <header className="kopfzeile start">
          <h1>Lookbook</h1>
          <button className="rund" onClick={zeigeMehr} aria-label="Mehr">
            <Ellipsis />
          </button>
        </header>
        <Hinweis alle={alle} />
        {!alle.length && (
          <p className="willkommen">
            Importiere 15 bis 20 Lieblingsoutfits aus deinen Fotos. Tippe dafür unten links auf das Bildsymbol.
          </p>
        )}
        <Raster alben={alben} />
      </main>
      <Leiste />
    </>
  )
}
