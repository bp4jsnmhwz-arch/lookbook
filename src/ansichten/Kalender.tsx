import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { alsDatum, monatsname, monatszellen, tagLang } from '../daten/datum'
import { db } from '../daten/db'
import type { Outfit } from '../daten/typen'
import { oeffne } from '../router'
import { Bild } from '../teile/Bild'
import { aufgabe, useHeute } from '../zustand'

const WOCHENTAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

export function Kalender() {
  const heute = useHeute()
  const jetzt = alsDatum(heute)
  const dieser = jetzt.getFullYear() * 12 + jetzt.getMonth()
  // Monate fortlaufend gezählt, damit Jahreswechsel keine Sonderfälle brauchen
  const [wahl, setWahl] = useState(dieser)
  const jahr = Math.floor(wahl / 12)
  const monat = wahl % 12
  const zellen = monatszellen(jahr, monat)

  const proTag = useLiveQuery(async () => {
    const tage = monatszellen(jahr, monat).filter((t) => t !== null)
    const eintraege = await db.tragen.where('datum').between(tage[0]!, tage.at(-1)!, true, true).toArray()
    const outfits = new Map(
      (await db.outfits.bulkGet([...new Set(eintraege.map((e) => e.outfitId))])).flatMap((o) => (o ? [[o.id, o]] : [])),
    )
    const karte = new Map<string, Outfit[]>()
    for (const e of eintraege) {
      const o = outfits.get(e.outfitId)
      if (o) karte.set(e.datum, [...(karte.get(e.datum) ?? []), o])
    }
    return karte
  }, [jahr, monat])

  return (
    <div className="seite kalender">
      <header className="kopfzeile">
        <h1>{monatsname(jahr, monat)}</h1>
        {wahl !== dieser && (
          <button className="knopf schmal" onClick={() => setWahl(dieser)}>
            Heute
          </button>
        )}
        <button className="rund" onClick={() => setWahl(wahl - 1)} aria-label="Voriger Monat">
          <ChevronLeft />
        </button>
        <button className="rund" onClick={() => setWahl(wahl + 1)} disabled={wahl >= dieser} aria-label="Nächster Monat">
          <ChevronRight />
        </button>
      </header>
      <div className="wochentage" aria-hidden>
        {WOCHENTAGE.map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>
      <div className="monat">
        {zellen.map((tag, i) => {
          if (!tag) return <span key={i} />
          const outfits = proTag?.get(tag) ?? []
          const einziges = outfits.length === 1 ? outfits[0] : undefined
          return (
            <button
              key={tag}
              className="tag"
              disabled={tag > heute}
              aria-current={tag === heute ? 'date' : undefined}
              aria-label={`${tagLang(tag)}, ${outfits.length ? `${outfits.length} Outfit${outfits.length > 1 ? 's' : ''}` : 'nachtragen'}`}
              onClick={() =>
                einziges
                  ? oeffne({ art: 'outfit', id: einziges.id, tag })
                  : aufgabe.setze({ art: 'tag', datum: tag })
              }
            >
              {outfits[0] && <Bild key={outfits[0].bildId} bildId={outfits[0].bildId} />}
              <span className="tageszahl">{Number(tag.slice(8))}</span>
              {outfits.length > 1 && <span className="mehrzahl">+{outfits.length - 1}</span>}
            </button>
          )
        })}
      </div>
      {proTag?.size === 0 && <p className="leise mittig">Tippe auf einen vergangenen Tag, um ein Outfit nachzutragen.</p>}
    </div>
  )
}
