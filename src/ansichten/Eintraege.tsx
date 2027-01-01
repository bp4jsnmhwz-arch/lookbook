import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { aendereTragen, loescheTragen } from '../daten/aktionen'
import { heute, istTag, tagLang } from '../daten/datum'
import { db } from '../daten/db'
import { WETTERLAGEN, type Outfit, type Tag, type Tragen, type Wetterlage } from '../daten/typen'
import { oeffne } from '../router'
import { Bild } from '../teile/Bild'
import { Blatt } from '../teile/Blatt'
import { DateiKnopf, wetterText } from '../teile/Kleinteile'
import { aufgabe, fehlertext, melde, starteSpeichern, ziehAn } from '../zustand'
import { Auswahl } from './Auswahl'

/** Einen Trage-Eintrag ändern oder entfernen. */
export function EintragBlatt({ eintrag, schliesse }: { eintrag: Tragen; schliesse: () => void }) {
  const [datum, setDatum] = useState(eintrag.datum)
  const [temperatur, setTemperatur] = useState(eintrag.temperatur?.toString() ?? '')
  const [wetterlage, setWetterlage] = useState<Wetterlage | ''>(eintrag.wetterlage ?? '')
  const [outfitId, setOutfitId] = useState(eintrag.outfitId)
  const [auswahl, setAuswahl] = useState(false)
  const [fehler, setFehler] = useState<string>()
  const outfit = useLiveQuery(() => db.outfits.get(outfitId), [outfitId])

  async function speichere() {
    if (!istTag(datum)) return setFehler('Bitte ein Datum wählen.')
    if (datum > heute()) return setFehler('Das Datum liegt in der Zukunft.')
    const zahl = temperatur.trim() ? Number(temperatur.replace(',', '.').replace('−', '-')) : undefined
    if (zahl !== undefined && !(Math.abs(zahl) <= 60)) return setFehler('Bitte eine Temperatur in °C eingeben.')
    try {
      const ok = await aendereTragen({
        id: eintrag.id,
        outfitId,
        datum,
        temperatur: zahl === undefined ? undefined : Math.round(zahl),
        wetterlage: wetterlage || undefined,
      })
      if (!ok) return setFehler('Dieses Outfit ist an dem Tag schon eingetragen.')
      schliesse()
    } catch (e) {
      setFehler(fehlertext(e))
    }
  }

  return (
    <Blatt
      titel="Eintrag ändern"
      schliesse={schliesse}
      fuss={
        <>
          {fehler && (
            <p className="fehler" role="alert">
              {fehler}
            </p>
          )}
          <button className="knopf haupt breit" onClick={speichere}>
            Speichern
          </button>
        </>
      }
    >
      <div className="eintrag">
        {outfit && <Bild className="eintrag-bild" bildId={outfit.bildId} />}
        <div className="felder">
          <label>
            Datum
            <input className="eingabe" type="date" max={heute()} value={datum} onChange={(e) => setDatum(e.target.value)} />
          </label>
          <label>
            Temperatur in °C
            <input
              className="eingabe"
              type="text"
              autoComplete="off"
              value={temperatur}
              onChange={(e) => setTemperatur(e.target.value)}
            />
          </label>
          <label>
            Wetter
            <select
              className="eingabe"
              value={wetterlage}
              onChange={(e) => setWetterlage(e.target.value as Wetterlage | '')}
            >
              <option value="">Keine Angabe</option>
              {Object.entries(WETTERLAGEN).map(([wert, name]) => (
                <option key={wert} value={wert}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <div className="paar">
        <button className="knopf" onClick={() => setAuswahl(true)}>
          Anderes Outfit
        </button>
        <button
          className="knopf gefahrtext"
          onClick={async () => {
            await loescheTragen(eintrag.id)
            schliesse()
            melde('Eintrag entfernt. Das Outfit bleibt erhalten.', {
              name: 'Rückgängig',
              tue: () => void db.tragen.put(eintrag),
            })
          }}
        >
          Entfernen
        </button>
      </div>
      {auswahl && (
        <Auswahl
          titel="Outfit auswählen"
          schliesse={() => setAuswahl(false)}
          waehle={(id) => {
            setOutfitId(id)
            setAuswahl(false)
          }}
        />
      )}
    </Blatt>
  )
}

/** Alle Outfits eines Tages: ansehen, ändern, nachtragen. */
export function TagBlatt({ datum }: { datum: Tag }) {
  const schliesse = () => aufgabe.setze(null)
  const [auswahl, setAuswahl] = useState(false)
  const [eintrag, setEintrag] = useState<Tragen>()
  const zeilen = useLiveQuery(async () => {
    const eintraege = await db.tragen.where('datum').equals(datum).toArray()
    const outfits = await db.outfits.bulkGet(eintraege.map((e) => e.outfitId))
    return eintraege.flatMap((e, i) => (outfits[i] ? [{ eintrag: e, outfit: outfits[i] as Outfit }] : []))
  }, [datum])

  return (
    <Blatt titel={tagLang(datum)} schliesse={schliesse}>
      {zeilen?.length === 0 && <p className="leise">Für diesen Tag ist noch nichts eingetragen.</p>}
      <ul className="tagesliste">
        {zeilen?.map(({ eintrag: e, outfit }) => (
          <li key={e.id}>
            <button
              className="tagesbild"
              aria-label="Outfit öffnen"
              onClick={() => {
                schliesse()
                oeffne({ art: 'outfit', id: outfit.id, tag: datum })
              }}
            >
              <Bild bildId={outfit.bildId} />
            </button>
            <span className="leise">{wetterText(e)}</span>
            <button className="knopf" onClick={() => setEintrag(e)}>
              Ändern
            </button>
          </li>
        ))}
      </ul>
      <div className="stapel">
        <button className="knopf haupt" onClick={() => setAuswahl(true)}>
          {zeilen?.length ? 'Weiteres Outfit eintragen' : 'Vorhandenes Outfit eintragen'}
        </button>
        <DateiKnopf wenn={([datei]) => datei && starteSpeichern(datei, datum)}>Neues Foto hinzufügen</DateiKnopf>
      </div>
      {eintrag && <EintragBlatt eintrag={eintrag} schliesse={() => setEintrag(undefined)} />}
      {auswahl && (
        <Auswahl
          titel="Was hattest du an?"
          schliesse={() => setAuswahl(false)}
          waehle={async (id) => {
            if (await ziehAn(id, datum)) schliesse()
          }}
        />
      )}
    </Blatt>
  )
}
