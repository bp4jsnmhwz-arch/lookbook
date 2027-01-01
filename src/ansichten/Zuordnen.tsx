import { useLiveQuery } from 'dexie-react-hooks'
import { Check, Minus } from 'lucide-react'
import { useState } from 'react'
import { setzeKategorie } from '../daten/aktionen'
import { db } from '../daten/db'
import type { Outfit } from '../daten/typen'
import { Bild } from '../teile/Bild'
import { Blatt } from '../teile/Blatt'
import { useKategorien } from '../teile/Felder'
import { KategorieBlatt } from '../teile/KategorieBlatt'
import { aufgabe, fehlertext, melde } from '../zustand'

const schliesse = () => aufgabe.setze(null)

/** Kategorien für ein Outfit (langes Drücken) oder mehrere ausgewählte. Jeder Tipp ist sofort gespeichert. */
export function Zuordnen({ outfitIds, fertig }: { outfitIds: string[]; fertig?: () => void }) {
  const outfits = useLiveQuery(
    async () => (await db.outfits.bulkGet(outfitIds)).filter((o): o is Outfit => !!o),
    [outfitIds],
  )
  const kategorien = useKategorien()
  const [neu, setNeu] = useState(false)
  if (!outfits?.length || !kategorien) return null
  const setze = (id: string, drin: boolean) => setzeKategorie(outfitIds, id, drin).catch((e) => melde(fehlertext(e)))
  return (
    <Blatt
      titel="Kategorien"
      schliesse={schliesse}
      fuss={
        <button
          className="knopf haupt breit"
          onClick={() => {
            schliesse()
            fertig?.()
          }}
        >
          Fertig
        </button>
      }
    >
      <div className="zeile">
        <div className="stapelbild">
          {outfits.slice(0, 3).map((o) => (
            <Bild key={o.id} className="daumenbild" bildId={o.bildId} />
          ))}
        </div>
        <p className="leise">
          {outfits.length > 1 ? `Für ${outfits.length} Outfits. ` : ''}Tippe alle an, die passen. Das wird sofort
          gespeichert.
        </p>
      </div>
      <div className="ziele">
        {kategorien.map((k) => {
          const drin = outfits.filter((o) => o.kategorieIds.includes(k.id)).length
          const alle = drin === outfits.length
          return (
            <button
              key={k.id}
              className="ziel"
              aria-pressed={alle || (drin > 0 && 'mixed')}
              onClick={() => void setze(k.id, !alle)}
            >
              {alle ? <Check size={18} aria-hidden /> : drin > 0 && <Minus size={18} aria-hidden />}
              {k.name}
            </button>
          )
        })}
        <button className="ziel neu" onClick={() => setNeu(true)}>
          Neu
        </button>
      </div>
      {neu && <KategorieBlatt schliesse={() => setNeu(false)} angelegt={(id) => void setze(id, true)} />}
    </Blatt>
  )
}
