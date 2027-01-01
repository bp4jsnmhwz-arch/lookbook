import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, Pencil, Shuffle } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { aendereOutfit } from '../daten/aktionen'
import { db } from '../daten/db'
import { WAERMEN, type Outfit } from '../daten/typen'
import { zurueck } from '../router'
import { Bild } from '../teile/Bild'
import { Herz, useKategorien } from '../teile/Felder'
import { Leer } from '../teile/Kleinteile'
import { useLangDruck } from '../teile/langdruck'
import { aufgabe } from '../zustand'

/** Fisher-Yates: jede Reihenfolge gleich wahrscheinlich, jedes Outfit genau einmal. */
function mische<T>(liste: readonly T[]): T[] {
  const m = [...liste]
  for (let i = m.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[m[i], m[j]] = [m[j]!, m[i]!]
  }
  return m
}

interface Props {
  ids: string[]
  start?: string
  neuMischen?: () => void
}

/** Großes Foto, seitlich durchwischen. Die Reihenfolge steht beim Öffnen fest. */
export function Betrachter({ ids: anfang, start, neuMischen }: Props) {
  const [ids] = useState(anfang)
  const outfits = useLiveQuery(async () => (await db.outfits.bulkGet(ids)).filter((o): o is Outfit => !!o), [ids])
  const kategorien = useKategorien()
  const [stelle, setStelle] = useState(() => Math.max(0, start ? ids.indexOf(start) : 0))
  const bahn = useRef<HTMLDivElement>(null)
  const geladen = !!outfits

  useLayoutEffect(() => {
    if (geladen && bahn.current) bahn.current.scrollLeft = stelle * bahn.current.clientWidth
    // Nur einmal beim Öffnen an die angetippte Stelle springen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geladen])

  // Letztes Outfit gelöscht: zurück zum Album
  const leer = outfits?.length === 0
  useEffect(() => {
    if (leer) zurueck()
  }, [leer])

  const aktuelles = outfits?.[neuMischen ? stelle : Math.min(stelle, outfits.length - 1)]
  const merkmale = aktuelles && [
    ...(kategorien ?? []).filter((k) => aktuelles.kategorieIds.includes(k.id)).map((k) => k.name),
    ...WAERMEN.filter((w) => w.wert === aktuelles.waerme).map((w) => w.name),
  ]

  const lang = useLangDruck(() => aktuelles && aufgabe.setze({ art: 'zuordnen', outfitId: aktuelles.id }))

  return (
    <div className="ebene betrachter">
      <header>
        <button className="rund" onClick={zurueck} aria-label="Zurück">
          <ChevronLeft />
        </button>
        {outfits && aktuelles && outfits.length > 1 && (
          <span className="leise">
            {outfits.indexOf(aktuelles) + 1} von {outfits.length}
          </span>
        )}
      </header>
      <div
        ref={bahn}
        {...lang}
        className="bahn"
        data-scroll
        tabIndex={0}
        aria-label="Outfits zum Durchwischen"
        onScroll={(e) => setStelle(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
      >
        {outfits?.map((o) => (
          <Bild key={o.id} className="karte" bildId={o.bildId} art="foto" alt={o.notiz || 'Outfit'} />
        ))}
        {neuMischen && outfits && (
          <div className="karte ende">
            <Leer titel="Das waren alle" text="Jedes Outfit war genau einmal dabei.">
              <button className="knopf haupt" onClick={neuMischen}>
                <Shuffle aria-hidden /> Neu mischen
              </button>
            </Leer>
          </div>
        )}
      </div>
      <footer style={{ visibility: aktuelles ? undefined : 'hidden' }}>
        <div>
          <strong>{merkmale?.join(' · ') || 'Ohne Kategorie'}</strong>
          {aktuelles?.notiz && <p className="leise">{aktuelles.notiz}</p>}
        </div>
        <Herz
          an={!!aktuelles?.favorit}
          setze={(favorit) => aktuelles && void aendereOutfit(aktuelles.id, { favorit })}
        />
        <button
          className="rund"
          aria-label="Bearbeiten"
          onClick={() => aktuelles && aufgabe.setze({ art: 'bearbeiten', outfitId: aktuelles.id })}
        >
          <Pencil />
        </button>
      </footer>
    </div>
  )
}

export function Gemischt({ ids }: { ids: string[] }) {
  const [runde, setRunde] = useState(() => ({ nr: 0, ids: mische(ids) }))
  return (
    <Betrachter key={runde.nr} ids={runde.ids} neuMischen={() => setRunde({ nr: runde.nr + 1, ids: mische(ids) })} />
  )
}
