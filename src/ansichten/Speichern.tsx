import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { legeOutfitsAn } from '../daten/aktionen'
import type { Bild } from '../daten/bild'
import { Blatt, Frage } from '../teile/Blatt'
import { useKategorien } from '../teile/Felder'
import { KategorieBlatt } from '../teile/KategorieBlatt'
import { aufgabe, fehlertext, melde } from '../zustand'

interface Props {
  url: string
  bild: Promise<Bild>
  kamera: boolean
  vorschlag?: string
}

/** Ein Tipp auf die Kategorie speichert. Alles andere lässt sich später ergänzen. */
export function Speichern({ url, bild, kamera, vorschlag }: Props) {
  const kategorien = useKategorien()
  const [fehler, setFehler] = useState<string>()
  const [fragen, setFragen] = useState(false)
  const [neu, setNeu] = useState(false)
  const [laeuft, setLaeuft] = useState(false)
  const gesperrt = useRef(false)

  useEffect(() => {
    bild.catch((e) => setFehler(fehlertext(e)))
  }, [bild])

  const schliesse = () => {
    aufgabe.setze(null)
    URL.revokeObjectURL(url)
  }

  async function speichere(kategorieId?: string, name?: string) {
    if (gesperrt.current) return // Doppeltipp legt kein zweites Outfit an
    gesperrt.current = true
    setLaeuft(true)
    try {
      const [id] = await legeOutfitsAn([
        { bild: await bild, angaben: { kategorieIds: kategorieId ? [kategorieId] : [], favorit: false, notiz: '' } },
      ])
      schliesse()
      melde(name ? `In „${name}“ gespeichert.` : 'Gespeichert.', {
        name: 'Ergänzen',
        tue: () => aufgabe.setze({ art: 'bearbeiten', outfitId: id! }),
      })
    } catch (e) {
      setFehler(fehlertext(e))
      gesperrt.current = false
      setLaeuft(false)
    }
  }

  return (
    <Blatt
      voll
      ohneKopf
      titel="Wohin damit?"
      schliesse={() => setFragen(true)}
      fuss={
        <>
          <h2>Wohin damit?</h2>
          {fehler && (
            <p className="fehler" role="alert">
              {fehler}
            </p>
          )}
          <div className="ziele">
            {kategorien?.map((k) => (
              <button
                key={k.id}
                className={k.id === vorschlag ? 'ziel vorschlag' : 'ziel'}
                disabled={laeuft}
                onClick={() => speichere(k.id, k.name)}
              >
                {k.name}
              </button>
            ))}
            <button className="ziel neu" disabled={laeuft} onClick={() => setNeu(true)}>
              Neu
            </button>
          </div>
          <button className="text leise" disabled={laeuft} onClick={() => speichere()}>
            Ohne Kategorie speichern
          </button>
        </>
      }
    >
      <img className="aufnahme" src={url} alt="Neues Foto" />
      <button className="rund schwebend" onClick={() => setFragen(true)} aria-label="Schließen">
        <X />
      </button>
      {neu && <KategorieBlatt schliesse={() => setNeu(false)} angelegt={(id) => void speichere(id)} />}
      {fragen && (
        <Frage
          titel="Foto verwerfen?"
          text={
            kamera
              ? 'Das Foto liegt nur hier, nicht in deiner Fotos-App. Es ist danach weg.'
              : 'Es wird nichts gespeichert. Das Foto in deiner Fotos-App bleibt erhalten.'
          }
          ja="Verwerfen"
          nein="Weiter"
          onJa={schliesse}
          onNein={() => setFragen(false)}
        />
      )}
    </Blatt>
  )
}
