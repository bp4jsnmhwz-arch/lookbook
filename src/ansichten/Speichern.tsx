import { useEffect, useRef, useState } from 'react'
import { legeOutfitsAn, type OutfitAngaben } from '../daten/aktionen'
import type { Bild } from '../daten/bild'
import { heute, tagLang } from '../daten/datum'
import type { Tag } from '../daten/typen'
import { useWetter, waermeAus } from '../daten/wetter'
import { Blatt, Frage } from '../teile/Blatt'
import { OutfitFelder } from '../teile/Felder'
import { aufgabe, fehlertext, melde, wetterFuer, wetterNachtragen } from '../zustand'

export function Speichern({ url, bild, datum }: { url: string; bild: Promise<Bild>; datum: Tag }) {
  const { wetter } = useWetter()
  const [angaben, setAngaben] = useState<OutfitAngaben>({ kategorieIds: [], favorit: false, notiz: '' })
  const [waermeBeruehrt, setWaermeBeruehrt] = useState(false)
  const [fehler, setFehler] = useState<string>()
  const [fragen, setFragen] = useState(false)
  const [laeuft, setLaeuft] = useState(false)
  const gesperrt = useRef(false)

  useEffect(() => {
    bild.catch((e) => setFehler(fehlertext(e)))
  }, [bild])

  const vorschlag = datum === heute() && wetter && !waermeBeruehrt ? waermeAus(wetter.hoch) : undefined
  const vollstaendig = { ...angaben, waerme: waermeBeruehrt ? angaben.waerme : vorschlag }

  const schliesse = () => {
    aufgabe.setze(null)
    URL.revokeObjectURL(url)
  }

  async function speichere() {
    if (gesperrt.current) return // Doppeltipp legt kein zweites Outfit an
    gesperrt.current = true
    setLaeuft(true)
    try {
      const { waerme, ...rest } = vollstaendig
      const [neu] = await legeOutfitsAn([
        {
          bild: await bild,
          angaben: { ...rest, notiz: rest.notiz.trim(), ...(waerme && { waerme }) },
          getragen: { datum, ...wetterFuer(datum) },
        },
      ])
      wetterNachtragen(neu!.tragenId!, datum)
      schliesse()
      melde('Outfit gespeichert.')
    } catch (e) {
      setFehler(fehlertext(e))
      gesperrt.current = false
      setLaeuft(false)
    }
  }

  return (
    <Blatt
      voll
      titel={datum === heute() ? 'Heute' : tagLang(datum)}
      schliesse={() => setFragen(true)}
      fuss={
        <>
          {fehler && (
            <p className="fehler" role="alert">
              {fehler}
            </p>
          )}
          <button className="knopf haupt breit" disabled={laeuft} onClick={speichere}>
            {laeuft ? 'Speichert …' : 'Speichern'}
          </button>
        </>
      }
    >
      <div className="speichern">
        <div className="speichern-foto">
          <img src={url} alt="Aufgenommenes Foto" />
        </div>
        <OutfitFelder
          angaben={vollstaendig}
          setze={(a) => {
            if (a.waerme !== vollstaendig.waerme) setWaermeBeruehrt(true)
            setAngaben(a)
          }}
          waermeHinweis={vorschlag && `Wärme vorgeschlagen nach dem Tageshoch von ${wetter!.hoch} °C`}
        />
      </div>
      {fragen && (
        <Frage
          titel="Foto verwerfen?"
          text="Das Foto liegt nur hier, nicht in deiner Fotos-App. Es ist danach weg."
          ja="Verwerfen"
          nein="Weiter bearbeiten"
          onJa={schliesse}
          onNein={() => setFragen(false)}
        />
      )}
    </Blatt>
  )
}
