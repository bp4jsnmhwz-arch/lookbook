import { useLiveQuery } from 'dexie-react-hooks'
import { Crop } from 'lucide-react'
import { useEffect, useState } from 'react'
import { aendereOutfit, ersetzeFoto, loescheOutfit, type OutfitAngaben } from '../daten/aktionen'
import { verarbeiteFoto, type Bild as Bilddaten } from '../daten/bild'
import { db } from '../daten/db'
import type { Outfit } from '../daten/typen'
import type { Rahmen } from '../daten/zuschnitt'
import { Bild } from '../teile/Bild'
import { Blatt, Frage } from '../teile/Blatt'
import { OutfitFelder } from '../teile/Felder'
import { DateiKnopf } from '../teile/Kleinteile'
import { aufgabe, fehlertext, melde } from '../zustand'
import { Zuschneiden } from './Zuschneiden'

const schliesse = () => aufgabe.setze(null)

export function Bearbeiten({ outfitId }: { outfitId: string }) {
  const outfit = useLiveQuery(() => db.outfits.get(outfitId), [outfitId])
  return outfit ? <Formular outfit={outfit} /> : null
}

async function bisherigesFoto(bildId: string): Promise<Bilddaten | undefined> {
  const [foto, vorschau] = await Promise.all([db.fotos.get(bildId), db.vorschau.get(bildId)])
  const blob = (daten: ArrayBuffer) => new Blob([daten], { type: 'image/jpeg' })
  return foto && vorschau && { foto: blob(foto.daten), vorschau: blob(vorschau.daten) }
}

/** Geändertes Foto, das erst „Speichern“ übernimmt. quelle ist der unbeschnittene Stand. */
interface NeuesFoto {
  quelle: Blob
  bild: Bilddaten
  rahmen?: Rahmen
}

function Vorschau({ outfit, neu }: { outfit: Outfit; neu?: Bilddaten }) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!neu) return
    const u = URL.createObjectURL(neu.vorschau)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [neu])
  if (!neu) return <Bild className="daumenbild gross" bildId={outfit.bildId} />
  return <div className="bild daumenbild gross">{url && <img src={url} alt="Geändertes Foto" />}</div>
}

function Formular({ outfit }: { outfit: Outfit }) {
  const [angaben, setAngaben] = useState<OutfitAngaben>({
    kategorieIds: outfit.kategorieIds,
    favorit: outfit.favorit,
    notiz: outfit.notiz,
    waerme: outfit.waerme,
  })
  const [neu, setNeu] = useState<NeuesFoto>()
  const [schnitt, setSchnitt] = useState<Blob>()
  const [loeschen, setLoeschen] = useState(false)
  const [laeuft, setLaeuft] = useState(false)
  const [fehler, setFehler] = useState<string>()

  async function versuche(tue: () => Promise<unknown>) {
    setLaeuft(true)
    setFehler(undefined)
    try {
      await tue()
    } catch (e) {
      setFehler(fehlertext(e))
    }
    setLaeuft(false)
  }

  async function sichere() {
    const altes = neu && (await bisherigesFoto(outfit.bildId))
    if (neu) await ersetzeFoto(outfit.id, neu.bild)
    await aendereOutfit(outfit.id, { ...angaben, notiz: angaben.notiz.trim() })
    schliesse()
    melde(
      'Änderungen gespeichert.',
      altes && {
        name: 'Altes Foto zurück',
        tue: () => void ersetzeFoto(outfit.id, altes).catch((e) => melde(fehlertext(e))),
      },
    )
  }

  return (
    <Blatt
      titel="Bearbeiten"
      schliesse={schliesse}
      gesperrt={laeuft}
      fuss={
        <>
          {fehler && (
            <p className="fehler" role="alert">
              {fehler}
            </p>
          )}
          <button className="knopf haupt breit" disabled={laeuft} onClick={() => versuche(sichere)}>
            Speichern
          </button>
        </>
      }
    >
      <div className="fotozeile">
        <Vorschau outfit={outfit} neu={neu?.bild} />
        <div className="stapel">
          <button
            className="knopf"
            disabled={laeuft}
            onClick={() =>
              versuche(async () => {
                const quelle = neu?.quelle ?? (await bisherigesFoto(outfit.bildId))?.foto
                if (!quelle) throw new Error('Das Foto konnte nicht gelesen werden.')
                setSchnitt(quelle)
              })
            }
          >
            <Crop aria-hidden size={20} /> Zuschneiden
          </button>
          <DateiKnopf
            wenn={([datei]) =>
              datei &&
              versuche(async () => {
                const bild = await verarbeiteFoto(datei)
                setNeu({ bild, quelle: bild.foto })
              })
            }
          >
            Foto ersetzen
          </DateiKnopf>
        </div>
      </div>
      <OutfitFelder angaben={angaben} setze={setAngaben} />
      <button className="knopf gefahrtext" disabled={laeuft} onClick={() => setLoeschen(true)}>
        Outfit löschen
      </button>
      {schnitt && (
        <Zuschneiden
          quelle={schnitt}
          start={neu?.rahmen}
          schliesse={() => setSchnitt(undefined)}
          uebernimm={(rahmen) => {
            setSchnitt(undefined)
            void versuche(async () => setNeu({ quelle: schnitt, rahmen, bild: await verarbeiteFoto(schnitt, rahmen) }))
          }}
        />
      )}
      {loeschen && (
        <Frage
          titel="Outfit löschen?"
          text="Das Foto und alle Angaben dazu werden endgültig gelöscht."
          ja="Outfit löschen"
          onNein={() => setLoeschen(false)}
          onJa={() => {
            setLoeschen(false)
            void versuche(async () => {
              await loescheOutfit(outfit.id)
              schliesse()
              melde('Outfit gelöscht.')
            })
          }}
        />
      )}
    </Blatt>
  )
}
