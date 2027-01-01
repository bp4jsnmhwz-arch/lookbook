import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, ChevronRight, Pencil } from 'lucide-react'
import { useRef, useState } from 'react'
import { aendereOutfit, ersetzeFoto, loescheOutfit, type OutfitAngaben } from '../daten/aktionen'
import { verarbeiteFoto } from '../daten/bild'
import { tagKurz, vorWieLange } from '../daten/datum'
import { db } from '../daten/db'
import { WAERMEN, type Outfit, type Tag, type Tragen } from '../daten/typen'
import { zurueck } from '../router'
import { Bild } from '../teile/Bild'
import { Blatt, Frage } from '../teile/Blatt'
import { Herz, OutfitFelder, useKategorien } from '../teile/Felder'
import { DateiKnopf, Leer, wetterText } from '../teile/Kleinteile'
import { aufgabe, fehlertext, melde, useHeute, ziehAn } from '../zustand'
import { EintragBlatt } from './Eintraege'

function Bearbeiten({ outfit, eintraege, schliesse }: { outfit: Outfit; eintraege: number; schliesse: () => void }) {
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
          <button
            className="knopf haupt breit"
            disabled={laeuft}
            onClick={() =>
              versuche(() => aendereOutfit(outfit.id, { ...angaben, notiz: angaben.notiz.trim() }), 'Änderungen gespeichert.')
            }
          >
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
              await aendereOutfit(outfit.id, { ...angaben, notiz: angaben.notiz.trim() })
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
          text={`Foto${eintraege ? ` und ${eintraege === 1 ? 'ein Trage-Eintrag' : `${eintraege} Trage-Einträge`}` : ''} werden endgültig gelöscht.`}
          ja="Outfit löschen"
          onNein={() => setLoeschen(false)}
          onJa={() => {
            setLoeschen(false)
            void versuche(async () => {
              await loescheOutfit(outfit.id)
              zurueck()
            }, 'Outfit gelöscht.')
          }}
        />
      )}
    </Blatt>
  )
}

export function OutfitDetail({ id, tag }: { id: string; tag?: Tag }) {
  const heute = useHeute()
  const daten = useLiveQuery(
    async () => ({
      outfit: await db.outfits.get(id),
      eintraege: (await db.tragen.where('outfitId').equals(id).sortBy('datum')).reverse(),
    }),
    [id],
  )
  const kategorien = useKategorien()
  const [bearbeiten, setBearbeiten] = useState(false)
  const [eintrag, setEintrag] = useState<Tragen>()
  const beschaeftigt = useRef(false)

  const kopf = (
    <button className="rund zurueck" onClick={zurueck} aria-label="Zurück">
      <ChevronLeft />
    </button>
  )
  if (!daten) return <div className="ueber">{kopf}</div>
  const { outfit, eintraege } = daten
  if (!outfit) {
    return (
      <div className="ueber">
        {kopf}
        <Leer titel="Nicht gefunden" text="Dieses Outfit gibt es nicht mehr." />
      </div>
    )
  }

  const merkmale = [
    ...(kategorien ?? []).filter((k) => outfit.kategorieIds.includes(k.id)).map((k) => k.name),
    WAERMEN.find((w) => w.wert === outfit.waerme)?.name,
  ].filter(Boolean)
  const heuteGetragen = eintraege.some((e) => e.datum === heute)
  const letztes = eintraege[0]

  return (
    <div className="ueber">
      <div className="detail" data-scroll>
        <Bild className="detail-foto" bildId={outfit.bildId} art="foto" alt={outfit.notiz || 'Outfit'} />
        <div className="detail-text">
          <div className="zeile">
            <p className="merkmale">{merkmale.join(' · ') || 'Ohne Kategorie'}</p>
            <Herz an={outfit.favorit} setze={(favorit) => void aendereOutfit(outfit.id, { favorit })} />
          </div>
          {outfit.notiz && <p>{outfit.notiz}</p>}
          <h2>{letztes ? `${eintraege.length}-mal getragen, zuletzt ${vorWieLange(letztes.datum, heute)}` : 'Noch nie getragen'}</h2>
          <ul className="liste">
            {eintraege.map((e) => (
              <li key={e.id}>
                <button onClick={() => setEintrag(e)}>
                  <span>{tagKurz(e.datum)}</span>
                  <span className="leise">{wetterText(e)}</span>
                  <ChevronRight size={18} aria-hidden className="leise" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <header className="detail-kopf">
        {kopf}
        <button className="rund" onClick={() => setBearbeiten(true)} aria-label="Bearbeiten">
          <Pencil />
        </button>
      </header>
      <footer className="detail-fuss">
        {tag && tag !== heute && (
          <button className="knopf" onClick={() => aufgabe.setze({ art: 'tag', datum: tag })}>
            {tagKurz(tag)} ändern
          </button>
        )}
        <button
          className="knopf haupt"
          disabled={heuteGetragen}
          onClick={async () => {
            if (beschaeftigt.current) return
            beschaeftigt.current = true
            await ziehAn(outfit.id, heute)
            beschaeftigt.current = false
          }}
        >
          {heuteGetragen ? 'Heute getragen' : 'Ziehe ich heute an'}
        </button>
      </footer>
      {bearbeiten && <Bearbeiten outfit={outfit} eintraege={eintraege.length} schliesse={() => setBearbeiten(false)} />}
      {eintrag && <EintragBlatt eintrag={eintrag} schliesse={() => setEintrag(undefined)} />}
    </div>
  )
}
