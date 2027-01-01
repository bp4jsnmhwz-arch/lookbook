import { useLiveQuery } from 'dexie-react-hooks'
import { Check } from 'lucide-react'
import { useState } from 'react'
import { schalteKategorie } from '../daten/aktionen'
import { db } from '../daten/db'
import { Bild } from '../teile/Bild'
import { Blatt } from '../teile/Blatt'
import { useKategorien } from '../teile/Felder'
import { KategorieBlatt } from '../teile/KategorieBlatt'
import { aufgabe, fehlertext, melde } from '../zustand'

const schliesse = () => aufgabe.setze(null)

/** Öffnet sich durch langes Drücken auf ein Outfit. Jeder Tipp ist sofort gespeichert. */
export function Zuordnen({ outfitId }: { outfitId: string }) {
  const outfit = useLiveQuery(() => db.outfits.get(outfitId), [outfitId])
  const kategorien = useKategorien()
  const [neu, setNeu] = useState(false)
  if (!outfit || !kategorien) return null
  const schalte = (id: string) => schalteKategorie(outfitId, id).catch((e) => melde(fehlertext(e)))
  return (
    <Blatt
      titel="Kategorien"
      schliesse={schliesse}
      fuss={
        <button className="knopf haupt breit" onClick={schliesse}>
          Fertig
        </button>
      }
    >
      <div className="zeile">
        <Bild className="daumenbild" bildId={outfit.bildId} />
        <p className="leise">Tippe alle an, die passen. Das wird sofort gespeichert.</p>
      </div>
      <div className="ziele">
        {kategorien.map((k) => (
          <button
            key={k.id}
            className="ziel"
            aria-pressed={outfit.kategorieIds.includes(k.id)}
            onClick={() => void schalte(k.id)}
          >
            {outfit.kategorieIds.includes(k.id) && <Check size={18} aria-hidden />}
            {k.name}
          </button>
        ))}
        <button className="ziel neu" onClick={() => setNeu(true)}>
          Neu
        </button>
      </div>
      {neu && <KategorieBlatt schliesse={() => setNeu(false)} angelegt={(id) => void schalte(id)} />}
    </Blatt>
  )
}
