import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { aendereOutfit, ersetzeFoto, loescheOutfit, type OutfitAngaben } from '../daten/aktionen'
import { verarbeiteFoto } from '../daten/bild'
import { db } from '../daten/db'
import type { Outfit } from '../daten/typen'
import { Blatt, Frage } from '../teile/Blatt'
import { OutfitFelder } from '../teile/Felder'
import { DateiKnopf } from '../teile/Kleinteile'
import { aufgabe, fehlertext, melde } from '../zustand'

const schliesse = () => aufgabe.setze(null)

export function Bearbeiten({ outfitId }: { outfitId: string }) {
  const outfit = useLiveQuery(() => db.outfits.get(outfitId), [outfitId])
  return outfit ? <Formular outfit={outfit} /> : null
}

function Formular({ outfit }: { outfit: Outfit }) {
  const [angaben, setAngaben] = useState<OutfitAngaben>({
    kategorieIds: outfit.kategorieIds,
    favorit: outfit.favorit,
    notiz: outfit.notiz,
    waerme: outfit.waerme,
  })
  const [loeschen, setLoeschen] = useState(false)
  const [laeuft, setLaeuft] = useState(false)
  const [fehler, setFehler] = useState<string>()

  async function versuche(tue: () => Promise<unknown>, text: string) {
    setLaeuft(true)
    setFehler(undefined)
    try {
      await tue()
      schliesse()
      melde(text)
    } catch (e) {
      setFehler(fehlertext(e))
      setLaeuft(false)
    }
  }
  const sichere = () => aendereOutfit(outfit.id, { ...angaben, notiz: angaben.notiz.trim() })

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
          <button className="knopf haupt breit" disabled={laeuft} onClick={() => versuche(sichere, 'Änderungen gespeichert.')}>
            Speichern
          </button>
        </>
      }
    >
      <OutfitFelder angaben={angaben} setze={setAngaben} />
      <div className="paar">
        <DateiKnopf
          wenn={([datei]) =>
            datei &&
            versuche(async () => {
              await ersetzeFoto(outfit.id, await verarbeiteFoto(datei))
              await sichere()
            }, 'Foto ersetzt.')
          }
        >
          Foto ersetzen
        </DateiKnopf>
        <button className="knopf gefahrtext" onClick={() => setLoeschen(true)}>
          Löschen
        </button>
      </div>
      {loeschen && (
        <Frage
          titel="Outfit löschen?"
          text="Das Foto und alle Angaben dazu werden endgültig gelöscht."
          ja="Outfit löschen"
          onNein={() => setLoeschen(false)}
          onJa={() => {
            setLoeschen(false)
            void versuche(() => loescheOutfit(outfit.id), 'Outfit gelöscht.')
          }}
        />
      )}
    </Blatt>
  )
}
