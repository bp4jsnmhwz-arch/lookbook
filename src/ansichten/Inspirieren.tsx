import { Shuffle, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { db } from '../daten/db'
import type { Outfit } from '../daten/typen'
import { zurueck } from '../router'
import { Bild } from '../teile/Bild'
import { Chip, useKategorien } from '../teile/Felder'
import { Leer } from '../teile/Kleinteile'
import { useHeute, ziehAn } from '../zustand'

/** Fisher-Yates: jede Reihenfolge gleich wahrscheinlich, jedes Outfit genau einmal. */
export function mische<T>(liste: readonly T[]): T[] {
  const m = [...liste]
  for (let i = m.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[m[i], m[j]] = [m[j]!, m[i]!]
  }
  return m
}

export function Inspirieren() {
  const heute = useHeute()
  const kategorien = useKategorien()
  const [kategorie, setKategorie] = useState<string>()
  const [runde, setRunde] = useState(0)
  const [stapel, setStapel] = useState<Outfit[]>()
  const [stelle, setStelle] = useState(0)
  const bahn = useRef<HTMLDivElement>(null)
  const gesperrt = useRef(false)

  // Einmal mischen je Runde. Keine Live-Abfrage, sonst sprängen die Karten beim Wischen.
  useEffect(() => {
    let weg = false
    const quelle = kategorie ? db.outfits.where('kategorieIds').equals(kategorie) : db.outfits.toCollection()
    void quelle.toArray().then((o) => {
      if (weg) return
      setStapel(mische(o))
      setStelle(0)
      bahn.current?.scrollTo({ left: 0, behavior: 'instant' })
    })
    return () => {
      weg = true
    }
  }, [kategorie, runde])

  const aktuelles = stapel?.[stelle]

  return (
    <div className="ueber inspirieren">
      <header>
        <div className="schiene" role="group" aria-label="Kategorie">
          {kategorien?.map((k) => (
            <Chip
              key={k.id}
              an={kategorie === k.id}
              onClick={() => setKategorie(kategorie === k.id ? undefined : k.id)}
            >
              {k.name}
            </Chip>
          ))}
        </div>
        <button className="rund" onClick={zurueck} aria-label="Schließen">
          <X />
        </button>
      </header>

      {stapel?.length === 0 ? (
        <Leer
          titel={kategorie ? 'Hier ist noch nichts' : 'Noch keine Outfits'}
          text={kategorie ? 'In dieser Kategorie gibt es kein Outfit.' : 'Importiere 15 bis 20 Lieblingsoutfits, dann geht es los.'}
        />
      ) : (
        <div
          key={`${kategorie}-${runde}`}
          ref={bahn}
          className="bahn"
          data-scroll
          tabIndex={0}
          aria-label="Outfits zum Durchwischen"
          onScroll={(e) => setStelle(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        >
          {stapel?.map((o) => <Bild key={o.id} className="karte" bildId={o.bildId} art="foto" alt={o.notiz || 'Outfit'} />)}
          {stapel && (
            <div className="karte ende">
              <Leer titel="Das waren alle" text={`Du hast ${stapel.length === 1 ? 'ein Outfit' : `${stapel.length} Outfits`} gesehen.`}>
                <button className="knopf haupt" onClick={() => setRunde(runde + 1)}>
                  <Shuffle aria-hidden /> Neu mischen
                </button>
              </Leer>
            </div>
          )}
        </div>
      )}

      <footer>
        <button
          className="knopf haupt breit"
          disabled={!aktuelles}
          onClick={async () => {
            if (!aktuelles || gesperrt.current) return
            gesperrt.current = true
            if (await ziehAn(aktuelles.id, heute)) zurueck()
            else gesperrt.current = false
          }}
        >
          Ziehe ich heute an
        </button>
      </footer>
    </div>
  )
}
